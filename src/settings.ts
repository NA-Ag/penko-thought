import {setSpanish,spanish} from './language'
import {preference} from './saving/preferences'

// Imported first, so the page starts with the language and colours chosen last time.
setSpanish(preference('spanish',spanish()))
document.documentElement.classList.toggle('dark',preference('dark',false))
