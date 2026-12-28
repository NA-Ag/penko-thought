import {Component,type ReactNode} from 'react'
import {canSave,isSealed,settle,startBlank,words as t} from './autosave'

interface State{broken:boolean;saved:boolean|null}
/** Shown in place of the app when something unexpected stops it, so nobody is left with an empty page. */
export class Recovery extends Component<{children:ReactNode},State>{
 state:State={broken:false,saved:null}
 static getDerivedStateFromError=()=>({broken:true})
 componentDidCatch(){
  if(isSealed()||!canSave())return this.setState({saved:false})
  settle().then(saved=>this.setState({saved}),()=>this.setState({saved:false}))
 }
 render(){
  const {broken,saved}=this.state
  if(!broken)return this.props.children
  return <main role="alert" style={{display:'block',height:'auto',maxWidth:520,margin:'12vh auto',padding:24,font:'16px/1.6 system-ui,sans-serif'}}>
   <h1 style={{fontSize:24}}>{t('Something went wrong','Algo salió mal')}</h1>
   <p>{saved?t('Your work is saved in this browser. Reload the page to go on.','Tu trabajo está guardado en este navegador. Recarga la página para continuar.')
    :saved===null?t('Saving…','Guardando…'):t('The latest changes could not be saved here. Try to go back before you reload the page.','Los últimos cambios no se pudieron guardar aquí. Intenta volver antes de recargar la página.')}</p>
   <p style={{display:'flex',flexWrap:'wrap',gap:8}}>
    <button type="button" style={{width:'auto',padding:'9px 14px'}} onClick={()=>this.setState({broken:false,saved:null})}>{t('Go back','Volver')}</button>
    <button type="button" style={{width:'auto',padding:'9px 14px'}} onClick={()=>location.reload()}>{t('Reload the page','Recargar la página')}</button>
    {saved&&<button type="button" style={{width:'auto',padding:'9px 14px'}} onClick={()=>{startBlank();this.setState({broken:false,saved:null})}}>{t('Open an empty file','Abrir un archivo vacío')}</button>}
   </p>
  </main>
 }
}
