import { createApp } from 'vue'
import App from './App.vue'
import './editor/fontawesome'
import { vTooltip } from './editor/tooltip'

const app = createApp(App)
app.directive('tooltip', vTooltip)
app.mount('#typad')
