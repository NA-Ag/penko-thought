import {readRange,type SheetData} from './calcEngine'

// Only imported cell values and formulas are evaluated. No workbook scripts.
self.onmessage=({data:{sheets,tab,range}}:MessageEvent<{sheets:SheetData[];tab:number;range:string}>)=>{
 try{self.postMessage({matrix:readRange(sheets,tab,range)})}catch{self.postMessage({error:true})}
}
