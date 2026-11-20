import { Fragment } from 'react'
import { splitRepeatedSpacingMarks } from '../utils/text-wrapping'

export default function UserText({ children }) {
  if (typeof children !== 'string') return children

  return splitRepeatedSpacingMarks(children).map((part, index) => (
    <Fragment key={index}>
      {index > 0 && <wbr />}
      {part}
    </Fragment>
  ))
}
