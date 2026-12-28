import {createRef} from 'react'

/** The Markdown field of the open note, while it is on screen. */
export const editor=createRef<HTMLTextAreaElement>()
export const selectedText=()=>{
 const field=editor.current
 return field?field.value.slice(field.selectionStart,field.selectionEnd):String(window.getSelection())
}
