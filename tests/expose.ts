// Names the browser tests use to read the open notebook. Loaded only by the test build.
import {templateBoard,visibleBoard} from '../src/board'
import {parseBook} from '../src/model'
import {localDate} from '../src/notebook'
import {store} from '../src/storage'
import {currentPage,getState,replaceBook,serialize,visit} from '../src/store'

Object.assign(window,{parseBook,serialize,visit,replaceBook,templateBoard,visibleBoard,localDate,store,page:currentPage})
Object.defineProperties(window,{
 book:{get:()=>getState().book},
 past:{get:()=>getState().past},
 future:{get:()=>getState().future}
})
