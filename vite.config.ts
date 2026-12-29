import {createHash} from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import react from '@vitejs/plugin-react'
import {defineConfig,type Plugin,type Rollup} from 'vite'
import {website} from './website'

const policy="default-src 'none'; connect-src 'none'; worker-src 'self' blob:; img-src data: blob:; style-src 'unsafe-inline'; script-src 'unsafe-inline'; base-uri 'none'; form-action 'none'"

/** Lets the page run only the scripts it was built with, each named by its hash. */
function lock(source:string){
 const html=source.replace(/\r\n?/g,'\n')
 const hashes=[...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(([,code])=>"'sha256-"+createHash('sha256').update(code).digest('base64')+"'")
 return html.replace(/(script-src [^;"]*)'unsafe-inline'/,(_,rule:string)=>rule+hashes.join(' '))
}
/** One HTML file with everything inside, so it opens from disk and works offline. */
function page(code:string,css:string){
 const icon='data:image/svg+xml;base64,'+fs.readFileSync(path.resolve(import.meta.dirname,'src/icon.svg')).toString('base64')
 const script=code.replace(/<\/(script)/gi,'<\\/$1').replace(/<!--/g,'<\\!--')
 return lock('<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="'+policy+'"><title>Penko Thought</title><link rel="icon" href="'+icon+'"><style>'+css+'</style></head><body spellcheck="false" translate="no"><div id="root"></div><script>'+script+'</script></body></html>')
}
function singleFile():Plugin{
 return {
  name:'penko-single-file',apply:'build',enforce:'post',
  generateBundle(_,bundle){
   const files=Object.values(bundle)
   const code=files.find((f):f is Rollup.OutputChunk=>f.type==='chunk'&&f.isEntry)!.code
   const css=files.filter((f):f is Rollup.OutputAsset=>f.type==='asset'&&f.fileName.endsWith('.css')).map(f=>f.source).join('')
   for(const name of Object.keys(bundle))delete bundle[name]
   for(const fileName of ['index.html','Penko-Thought.html'])this.emitFile({type:'asset',fileName,source:fileName==='index.html'?website(page(code,css)):page(code,css)})
  }
 }
}
export default defineConfig({
 plugins:[react(),singleFile()],
 build:{rollupOptions:{output:{format:'iife',inlineDynamicImports:true}}},
 server:{port:3113}
})
