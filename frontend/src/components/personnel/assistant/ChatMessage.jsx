import ReactMarkdown from 'react-markdown'
import remarkBreaks from 'remark-breaks'
import { detectTextDirection } from '../../../utils/textDirection'

const MARKDOWN_COMPONENTS = {
  p: ({ children }) => (
    <p className="mb-2.5 last:mb-0 leading-relaxed">{children}</p>
  ),
  strong: ({ children }) => (
    <strong className="font-semibold">{children}</strong>
  ),
  em: ({ children }) => <em className="italic">{children}</em>,
  ul: ({ children }) => (
    <ul className="list-disc ps-6 my-2 space-y-1.5 [&_ul]:my-1 [&_ol]:my-1">
      {children}
    </ul>
  ),
  ol: ({ children }) => (
    <ol className="list-decimal ps-6 my-2 space-y-1.5 [&_ul]:my-1 [&_ol]:my-1">
      {children}
    </ol>
  ),
  li: ({ children }) => <li className="leading-relaxed ps-1">{children}</li>,
  h1: ({ children }) => (
    <h1 className="text-[17px] font-bold mt-3 mb-1.5 first:mt-0">{children}</h1>
  ),
  h2: ({ children }) => (
    <h2 className="text-[16px] font-bold mt-3 mb-1.5 first:mt-0">{children}</h2>
  ),
  h3: ({ children }) => (
    <h3 className="text-[15px] font-semibold mt-2.5 mb-1 first:mt-0">
      {children}
    </h3>
  ),
  h4: ({ children }) => (
    <h4 className="text-[14px] font-semibold mt-2 mb-1 first:mt-0">
      {children}
    </h4>
  ),
  blockquote: ({ children }) => (
    <blockquote className="border-s-3 border-[#C65335]/40 ps-3 my-2 text-[#57423C] italic">
      {children}
    </blockquote>
  ),
  pre: ({ children }) => (
    <pre
      dir="ltr"
      className="my-2 p-3 rounded-xl bg-[#FAF0E8] border border-[#EADCD4] text-[13px] font-mono overflow-x-auto text-left"
    >
      {children}
    </pre>
  ),
  code: ({ children }) => (
    <code
      dir="ltr"
      className="px-1.5 py-0.5 rounded bg-[#FAF0E8] text-[#57423C] text-[13px] font-mono [pre_&]:bg-transparent [pre_&]:p-0 [pre_&]:rounded-none [pre_&]:text-[#342E2B]"
    >
      {children}
    </code>
  ),
  a: ({ href, children }) => (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="text-[#C65335] underline underline-offset-2 hover:text-[#B44629]"
    >
      {children}
    </a>
  ),
  hr: () => <hr className="my-3 border-[#EADCD4]" />,
}

export default function ChatMessage({ message, nomUtilisateur }) {
  const direction = detectTextDirection(message.content)
  const isAssistant = message.role !== 'user'

  return (
    <div
      className={`p-5 rounded-2xl border transition-all duration-200 ${
        message.role === 'user'
          ? 'bg-white border-[#EADCD4] ml-auto max-w-[85%] shadow-sm'
          : message.estErreur
            ? 'bg-red-50/60 border-red-200 text-red-900 max-w-[92%]'
            : 'bg-white/95 border-[#EADCD4] shadow-sm max-w-[92%]'
      }`}
    >
      <div className="flex items-center justify-between mb-2 pb-1 border-b border-[#F0E6E0]">
        <div className="flex items-center gap-2">
          <span
            className={`text-xs font-bold uppercase tracking-wider ${
              message.role === 'user' ? 'text-[#C65335]' : 'text-[#2E6F40]'
            }`}
          >
            {message.role === 'user' ? (nomUtilisateur || 'Vous') : 'Rafiq Assistant'}
          </span>
        </div>
        {message.date && (
          <span className="text-[11px] text-[#8D7B74]">{message.date}</span>
        )}
      </div>
      <div
        dir={direction}
        className="text-[14px] leading-relaxed text-[#342E2B] text-start break-words"
      >
        {isAssistant ? (
          <ReactMarkdown
            remarkPlugins={[remarkBreaks]}
            components={MARKDOWN_COMPONENTS}
          >
            {message.content || ''}
          </ReactMarkdown>
        ) : (
          <div className="whitespace-pre-wrap">{message.content}</div>
        )}
      </div>
    </div>
  )
}
