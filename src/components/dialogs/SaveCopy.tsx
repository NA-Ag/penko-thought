import {download,writeBook} from '../../actions'
import {boardImage} from '../../boardImage'
import {calcFile,showFile,writerFile} from '../../exchange'
import {t} from '../../language'
import {markdownFolder} from '../../markdownFiles'
import {markdown,lookup} from '../../notebook'
import {fail,openDrawer,show,useStore} from '../../store'
import {Cancel,Option,Sheet} from '../ui'
import {ProtectCopy} from './Notebooks'

export function SaveCopy(){
 const {book,current}=useStore(),p=lookup(book,current)!
 const exportAs=(extension:string,make:()=>Blob|Promise<Blob>)=>async()=>{try{download(await make(),p.title+'.'+extension)}catch{fail()}}
 return <Sheet title={t('Save a copy','Guardar una copia')}>
  <p>{t('Normal files and plain browser versions are readable by anyone with access. Only protected downloads and encrypted browser versions are encrypted. Page exports are plain. There is no password recovery.','Los archivos normales y versiones sin cifrar del navegador son legibles para quien tenga acceso. Solo las descargas protegidas y versiones cifradas usan contraseña. Las exportaciones de página no se cifran. No se puede recuperar la contraseña.')}</p>
  <small>{t('Notebook files preserve every page. Markdown can export every page. Other formats export the current one. Writer and Show use text outlines. Calc receives values.','Los archivos del cuaderno conservan todas las páginas. Markdown puede exportar todas. Los demás formatos exportan la página actual. Writer y Show usan esquemas de texto. Calc recibe valores.')}</small>
  <Option primary onClick={()=>writeBook('')}>{t('Notebook','Cuaderno')+' · .pthought'}</Option>
  <Option onClick={()=>show(<ProtectCopy action={writeBook}/>)}>{t('Password-protected notebook','Cuaderno con contraseña')}</Option>
  {p.kind==='board'&&<Option disabled={!p.items.length&&!p.ink.length} onClick={exportAs('png',()=>boardImage(book,p))}>{t('Board image','Imagen del tablero')+' · PNG'}</Option>}
  <Option onClick={exportAs('penko',()=>writerFile(book,p))}>{t('Writer document','Documento de Writer')+' · .penko'}</Option>
  {p.kind==='note'&&<Option onClick={exportAs('pshow',()=>showFile(p))}>{t('Show outline','Esquema de Show')+' · .pshow'}</Option>}
  {p.kind==='table'&&<Option onClick={exportAs('pcalc',()=>calcFile(p))}>{t('Calc workbook','Libro de Calc')+' · .pcalc'}</Option>}
  <Option onClick={exportAs('md',()=>new Blob([markdown(book,p)]))}>{t('Current page as Markdown','Página actual como Markdown')}</Option>
  <Option onClick={()=>{try{download(markdownFolder(book),book.title+'.zip')}catch{fail()}}}>{t('All pages as Markdown','Todas las páginas como Markdown')+' · ZIP'}</Option>
  <Option onClick={()=>openDrawer('library')}>{t('Browser library','Biblioteca del navegador')}</Option>
  <Cancel/>
 </Sheet>
}
export const DownloadCheck=({action}:{action:()=>void})=><Sheet title={t('Did the download finish?','¿Se completó la descarga?')}>
 <Option onClick={action}>{t('File saved','Archivo guardado')}</Option>
 <Cancel/>
</Sheet>
