import { Fragment } from 'react'
import UserText from './UserText'
import { splitLinks } from '../utils/linkify'

// Plain user text with http(s) addresses turned into links that open in a new tab.
export default function LinkifiedText({ children }) {
  if (typeof children !== 'string') return children

  return splitLinks(children).map((part, index) =>
    part.type === 'link' ? (
      <a
        key={index}
        href={part.href}
        target="_blank"
        rel="noopener noreferrer"
        className="text-[#6246c5] underline underline-offset-2 hover:text-[#4b34a3] focus-visible:rounded-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#6246c5]"
      >
        <UserText>{part.value}</UserText>
      </a>
    ) : (
      <Fragment key={index}>
        <UserText>{part.value}</UserText>
      </Fragment>
    )
  )
}
