// Offline design preview. Requests and the private dashboard require the server.
import fs from 'node:fs'
import seed from './seed.js'
const read=file=>fs.readFileSync('public/'+file,'utf8')
const js=read('app.js').replaceAll('export const','const').replace('export async function api(path, data) {','async function api(path,data){if(path==="site")return {siteData:'+JSON.stringify(seed)+'};if(path==="request")throw Error("Start the local server to submit a request.");return;').replaceAll('src="/','src="public/').replace('href="/menu.svg" download>Menu QR ↓','href="#menu">Menu ↑')
fs.writeFileSync('preview.html',read('index.html').replaceAll('BRAND',seed.site.name).replace('href="/style.css"','href="public/style.css"').replace(/<script.*?<\/script>/,'').replace('</body>',()=>'<script>'+js+'</script></body>'))
