import {t,toggleLanguage} from '../../language'
import {show} from '../../store'
import {Cancel,Option,Row,Sheet} from '../ui'

export const Problem=()=><Sheet title={t('Could not complete','No se pudo completar')}>
 <p>{t('Check the file, password or available storage. Keep a downloaded backup.','Revisa el archivo, la contraseña o el espacio disponible. Conserva una copia descargada.')}</p>
 <Cancel/>
</Sheet>

export const ShortOutline=()=><Sheet title={t('Choose a shorter outline','Elige un esquema más corto')}>
 <p>{t('Use up to 150 non-empty lines, each under 20,000 characters.','Usa hasta 150 líneas con menos de 20 000 caracteres por línea.')}</p>
 <Cancel/>
</Sheet>

export const PlainWarning=({action}:{action:()=>void})=><Sheet title={t('Create an unencrypted copy?','¿Crear una copia sin cifrar?')}>
 <p>{t('Anyone with access to this copy can read its contents.','Cualquier persona con acceso a esta copia puede leer su contenido.')}</p>
 <Cancel/>
 <Option onClick={action}>{t('Continue without encryption','Continuar sin cifrar')}</Option>
</Sheet>

export const Settings=()=><Sheet title={t('Settings','Ajustes')}>
 <Option onClick={toggleLanguage}>{t('Español','English')}</Option>
 <Option onClick={()=>show(<Shortcuts/>)}>{t('Keyboard shortcuts','Atajos de teclado')}</Option>
 <Cancel/>
</Sheet>

export function Shortcuts(){
 const keys=[
  ['Ctrl / ⌘ + /',t('Find a tool','Buscar herramienta')],
  ['Ctrl / ⌘ + K',t('Search notebook','Buscar en el cuaderno')],
  ['Ctrl / ⌘ + S',t('Save a copy','Guardar una copia')],
  ['Ctrl / ⌘ + Z',t('Undo','Deshacer')],
  ['Ctrl / ⌘ + Shift + Z',t('Redo','Rehacer')],
  ['Ctrl / ⌘ + P',t('Print the page','Imprimir la página')],
  ['Ctrl / ⌘ + Alt + N',t('New page','Nueva página')],
  ['Ctrl / ⌘ + B · I · U',t('Bold, italic, underline','Negrita, cursiva, subrayado')],
  ['Ctrl / ⌘ + E',t('Code','Código')],
  ['Ctrl / ⌘ + Shift + X · H',t('Strikethrough, highlight','Tachado, resaltado')],
  ['Ctrl / ⌘ + Enter',t('Make or tick a task','Crear o marcar una tarea')],
  ['Tab · Shift + Tab',t('Move a list item in or out','Mover un elemento de lista adentro o afuera')],
  ['Esc',t('Exit focus','Salir del enfoque')],
  ['[[',t('Choose a page to link','Elegir una página para enlazar')]
 ]
 return <Sheet title={t('Keyboard shortcuts','Atajos de teclado')}>
  {keys.map(([key,label])=><Row key={key}><kbd>{key}</kbd><span>{label}</span></Row>)}
  <Cancel/>
 </Sheet>
}
