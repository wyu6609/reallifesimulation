import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'

test('Tab, Apple and social previews use the apartment assets under the GitHub Pages path',()=>{
  const root=new URL('https://wyu6609.github.io/reallifesimulation/')
  const html=readFileSync(new URL('../index.html',import.meta.url),'utf8')
  const read=href=>{
    const url=new URL(href,root)
    assert.ok(url.href.startsWith(root.href))
    return readFileSync(new URL('../public/'+url.href.slice(root.href.length),import.meta.url))
  }
  const icons=[...html.matchAll(/<link rel="(icon|apple-touch-icon)"[^>]+>/g)].map(m=>m[0])
  assert.ok(icons.some(tag=>tag.includes('apple-touch-icon')))
  assert.ok(icons.some(tag=>tag.includes('favicon.ico')))
  for(const tag of icons){
    const bytes=read(tag.match(/href="([^"]+)"/)[1])
    const sizes=tag.match(/sizes="([^"]+)"/)[1].split(' ')
    if(tag.includes('.ico')){
      assert.equal(bytes.readUInt16LE(2),1)
      assert.equal(bytes.readUInt16LE(4),sizes.length)
      sizes.forEach((s,i)=>assert.equal(s,bytes[6+i*16]+'x'+bytes[7+i*16]))
    }else assert.equal(sizes[0],bytes.readUInt32BE(16)+'x'+bytes.readUInt32BE(20))
  }
  const share=html.match(/property="og:image" content="([^"]+)"/)[1]
  assert.equal(new URL(share).origin,root.origin)
  assert.equal(html.match(/name="twitter:image" content="([^"]+)"/)[1],share)
  const png=read(share)
  assert.equal(png.readUInt32BE(16),1024)
  assert.equal(png.readUInt32BE(20),1024)
})
