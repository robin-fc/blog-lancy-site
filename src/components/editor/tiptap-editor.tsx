'use client'

import { useEditor, useEditorState, EditorContent } from '@tiptap/react'
import StarterKit from '@tiptap/starter-kit'
import Placeholder from '@tiptap/extension-placeholder'
import Typography from '@tiptap/extension-typography'
import Underline from '@tiptap/extension-underline'
import TextAlign from '@tiptap/extension-text-align'
import Highlight from '@tiptap/extension-highlight'
import LinkExtension from '@tiptap/extension-link'
import { ArticleImage, ArticleVideo } from '@/components/editor/media-nodes'
import { MediaDialog } from '@/components/editor/media-dialog'
import { prepareImage } from '@/lib/media'
import { useRef, useEffect, useCallback, useState } from 'react'
import type { Editor } from '@tiptap/react'
import type { Transaction } from '@tiptap/pm/state'

import { sanitizeContent } from '@/lib/content'

interface TiptapEditorProps {
  content: string
  onChange: (html: string) => void
  onEditorReady?: (editor: Editor) => void
}

export function TiptapEditor({ content, onChange, onEditorReady }: TiptapEditorProps) {
  const isExternalUpdate = useRef(false)
  const [imageError, setImageError] = useState('')
  const [mediaDialog, setMediaDialog] = useState<"image" | "video" | null>(null)
  const [imageBusy, setImageBusy] = useState(false)
  const editorRef = useRef<Editor | null>(null)
  const cancelImages = useRef(false)
  const processingImages = useRef(false)
  const processImages = useCallback(async (files: File[]) => {
    const activeEditor = editorRef.current
    if (!activeEditor || processingImages.current) throw new Error('请等待当前图片处理结束')
    if (files.length > 8) throw new Error('一次最多插入 8 张图片，请分批选择')
    processingImages.current = true
    cancelImages.current = false
    setImageBusy(true)
    setImageError('正在读取并处理图片…')
    let bookmark = activeEditor.state.selection.getBookmark()
    const track = ({ transaction }: { transaction: Transaction }) => { bookmark = bookmark.map(transaction.mapping) }
    activeEditor.on('transaction', track)
    try {
      const nodes: { type: string; attrs?: Record<string, unknown> }[] = []
      const errors: string[] = []
      let total = activeEditor.getHTML().length
      for (const file of files) {
        if (cancelImages.current || activeEditor.isDestroyed) return
        try {
          const src = await prepareImage(file)
          if (total + src.length > 4000000) throw new Error('文章嵌入图片已达到约 3 MB，建议使用 HTTPS 图片链接，或先压缩图片')
          total += src.length
          nodes.push({ type: 'image', attrs: { src, alt: file.name.slice(0, 200), caption: '', widthPercent: 100, alignment: 'center' } })
        } catch (e) { errors.push(file.name + '：' + (e instanceof Error ? e.message : '读取失败')) }
      }
      if (cancelImages.current || activeEditor.isDestroyed) return
      if (!nodes.length) throw new Error(errors.join('；') || '没有可插入的图片')
      const selection = bookmark.resolve(activeEditor.state.doc)
      activeEditor.chain().focus().insertContentAt({ from: selection.from, to: selection.to }, [...nodes, { type: 'paragraph' }]).run()
      setImageError('已插入 ' + nodes.length + ' 张图片，仅保存在本机草稿。' + (errors.length ? ' 部分失败：' + errors.join('；') : '选中图片后可编辑说明、宽度和对齐。'))
    } finally {
      activeEditor.off('transaction', track)
      processingImages.current = false
      setImageBusy(false)
    }
  }, [])


  const editor = useEditor({
    immediatelyRender: false,
    extensions: [
      StarterKit.configure({
        heading: { levels: [1, 2, 3] },
        link: false,
        underline: false,
      }),
      Placeholder.configure({
        placeholder: '把文章粘贴到这里，或从这一行开始写...',
      }),
      Typography,
      Underline,
      TextAlign.configure({
        types: ['heading', 'paragraph'],
      }),
      Highlight.configure({
        multicolor: true,
      }),
      LinkExtension.configure({
        openOnClick: false,
        HTMLAttributes: {
          class: 'text-[#b23c22] underline cursor-pointer',
        },
      }),
      ArticleImage,
      ArticleVideo,
    ],
    content: sanitizeContent(content),
    editorProps: {
      handlePaste: (_view, event) => {
        const files = Array.from(event.clipboardData?.files || [])
        const richText = new DOMParser().parseFromString(event.clipboardData?.getData('text/html') || '', 'text/html').body.textContent?.trim()
        if (!files.length || richText) return false
        event.preventDefault()
        void processImages(files).catch((error: Error) => setImageError(error.message))
        return true
      },
      handleDrop: (view, event) => {
        const files = Array.from(event.dataTransfer?.files || [])
        if (!files.length) return false
        event.preventDefault()
        const position = view.posAtCoords({ left: event.clientX, top: event.clientY })
        if (position) editorRef.current?.commands.setTextSelection(position.pos)
        void processImages(files).catch((error: Error) => setImageError(error.message))
        return true
      },
      transformPastedHTML: (html) => sanitizeContent(html),
      attributes: {
        class: 'tiptap',
        role: 'textbox',
        'aria-label': '文章正文',
        'aria-multiline': 'true',
      },
    },
    onUpdate: ({ editor }) => {
      if (!isExternalUpdate.current) {
        onChange(editor.getHTML())
      }
    },
    onCreate: ({ editor }) => {
      onEditorReady?.(editor)
    },
  })

  useEditorState({ editor, selector: ({ editor }) => editor?.state })
  useEffect(() => { editorRef.current = editor; return () => { cancelImages.current = true; editorRef.current = null } }, [editor])

  // 监听外部内容变化
  useEffect(() => {
    if (editor && content !== editor.getHTML()) {
      isExternalUpdate.current = true
      editor.commands.setContent(sanitizeContent(content), { emitUpdate: false })
      isExternalUpdate.current = false
    }
  }, [content, editor])

  // 通知父组件 editor 实例
  useEffect(() => {
    if (editor) {
      onEditorReady?.(editor)
    }
  }, [editor, onEditorReady])

  const addLink = useCallback(() => {
    if (!editor) return
    const url = window.prompt('输入链接地址：')
    if (url && /^(https?:\/\/|mailto:)/i.test(url)) {
      editor.chain().focus().setLink({ href: url }).run()
    } else if (url) setImageError('链接仅支持 http、https 或 mailto 地址')
  }, [editor])

  return (
    <div className="overflow-hidden rounded-md border border-[#d8d1c3] bg-white">
      <div className="flex flex-wrap items-center gap-2 border-b border-[#ded7ca] bg-white p-3" aria-label="图片与视频工具">
        <button type="button" className="tool-button" disabled={!editor || imageBusy} onClick={() => setMediaDialog('image')}>图片</button>
        <button type="button" className="tool-button" disabled={!editor || imageBusy} onClick={() => setMediaDialog('video')}>视频</button>
        <button type="button" className="tool-button" disabled={!editor?.isActive('image') && !editor?.isActive('articleVideo')} onClick={() => setMediaDialog(editor?.isActive('articleVideo') ? 'video' : 'image')}>编辑选中素材</button>
        <button type="button" className="tool-button" disabled={!editor?.isActive('image') && !editor?.isActive('articleVideo')} onClick={() => editor?.chain().focus().deleteSelection().run()}>移除选中素材</button>
        {imageBusy && <button type="button" className="tool-button" onClick={() => { cancelImages.current = true; setImageError('已取消图片处理，正文保持不变') }}>取消图片处理</button>}
      </div>
      {mediaDialog && editor && <MediaDialog key={mediaDialog} kind={mediaDialog} editor={editor} onImages={processImages} onClose={() => { cancelImages.current = true; setMediaDialog(null); editor.commands.focus() }} />}
      {/* 工具栏 */}
      <div className="sticky top-0 z-10 flex min-h-11 items-center gap-0.5 overflow-x-auto border-b border-[#ded7ca] bg-[#f4efe5] px-3 py-1.5">
        {/* 撤销/重做 */}
        <ToolBtn title="撤销" shortcut="Ctrl+Z" onClick={() => editor?.chain().focus().undo().run()} disabled={!editor?.can().undo()}>
          ↩
        </ToolBtn>
        <ToolBtn title="重做" shortcut="Ctrl+Y" onClick={() => editor?.chain().focus().redo().run()} disabled={!editor?.can().redo()}>
          ↪
        </ToolBtn>

        <Divider />

        {/* 标题 */}
        <ToolBtn title="一级标题" active={editor?.isActive('heading', { level: 1 })} onClick={() => editor?.chain().focus().toggleHeading({ level: 1 }).run()}>
          H1
        </ToolBtn>
        <ToolBtn title="二级标题" active={editor?.isActive('heading', { level: 2 })} onClick={() => editor?.chain().focus().toggleHeading({ level: 2 }).run()}>
          H2
        </ToolBtn>
        <ToolBtn title="三级标题" active={editor?.isActive('heading', { level: 3 })} onClick={() => editor?.chain().focus().toggleHeading({ level: 3 }).run()}>
          H3
        </ToolBtn>

        <Divider />

        {/* 格式 */}
        <ToolBtn title="粗体" shortcut="Ctrl+B" active={editor?.isActive('bold')} onClick={() => editor?.chain().focus().toggleBold().run()}>
          <strong>B</strong>
        </ToolBtn>
        <ToolBtn title="斜体" shortcut="Ctrl+I" active={editor?.isActive('italic')} onClick={() => editor?.chain().focus().toggleItalic().run()}>
          <em>I</em>
        </ToolBtn>
        <ToolBtn title="下划线" shortcut="Ctrl+U" active={editor?.isActive('underline')} onClick={() => editor?.chain().focus().toggleUnderline().run()}>
          <u>U</u>
        </ToolBtn>
        <ToolBtn title="高亮" active={editor?.isActive('highlight')} onClick={() => editor?.chain().focus().toggleHighlight({ color: '#fef08a' }).run()}>
          标记
        </ToolBtn>

        <Divider />

        {/* 对齐 */}
        <ToolBtn title="左对齐" active={editor?.isActive({ textAlign: 'left' })} onClick={() => editor?.chain().focus().setTextAlign('left').run()}>
          ≡
        </ToolBtn>
        <ToolBtn title="居中" active={editor?.isActive({ textAlign: 'center' })} onClick={() => editor?.chain().focus().setTextAlign('center').run()}>
          ≡
        </ToolBtn>

        <Divider />

        {/* 列表 */}
        <ToolBtn title="无序列表" active={editor?.isActive('bulletList')} onClick={() => editor?.chain().focus().toggleBulletList().run()}>
          •
        </ToolBtn>
        <ToolBtn title="有序列表" active={editor?.isActive('orderedList')} onClick={() => editor?.chain().focus().toggleOrderedList().run()}>
          1.
        </ToolBtn>
        <ToolBtn title="引用" active={editor?.isActive('blockquote')} onClick={() => editor?.chain().focus().toggleBlockquote().run()}>
          &ldquo;
        </ToolBtn>

        <Divider />

        {/* 插入 */}
        <ToolBtn title="插入链接" onClick={addLink}>
          链接
        </ToolBtn>
        <ToolBtn title="插入图片" onClick={() => setMediaDialog("image")}>
          图片
        </ToolBtn>
        <ToolBtn title="分割线" onClick={() => editor?.chain().focus().setHorizontalRule().run()}>
          ―
        </ToolBtn>
      </div>

      {/* 编辑器内容 */}
      <EditorContent editor={editor} />
      {imageError && <p role="status" className="border-t px-4 py-3 text-xs leading-6">{imageError}</p>}
    </div>
  )
}

function ToolBtn({
  children,
  title,
  active,
  disabled,
  shortcut,
  onClick,
}: {
  children: React.ReactNode
  title: string
  active?: boolean
  disabled?: boolean
  shortcut?: string
  onClick: () => void
}) {
  return (
    <button
      type="button"
      aria-label={title}
      aria-pressed={active}
      onClick={onClick}
      disabled={disabled}
      title={shortcut ? `${title} (${shortcut})` : title}
      className={`shrink-0 whitespace-nowrap px-2 py-1 text-sm rounded transition-colors ${
        active
          ? 'bg-[#d64b2a] text-white'
          : disabled
          ? 'text-gray-300 cursor-not-allowed'
          : 'hover:bg-[#e5ded1] text-[#55584f]'
      }`}
    >
      {children}
    </button>
  )
}

function Divider() {
  return <div className="mx-1 h-5 w-px shrink-0 bg-[#d1c9ba]" />
}
