/**
 * The parts of the verifier site build that would otherwise differ between
 * two builds of one commit (scripts/finish-output.mjs).
 */
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { pinPrerenderedAt } from '../scripts/finish-output.mjs'

// Trimmed from a real verify-site/dist: the page's inline payload, the shell's
// inline payload and the extracted payload file.
const PAGE = '<script type="application/json" data-nuxt-data="nuxt-app" data-ssr="true" id="__NUXT_DATA__" data-src="/verify/_payload.json?_b=abc">[{"state":1,"once":3,"serverRendered":6,"path":7,"prerenderedAt":8},["Reactive",2],{},["Set"],["ShallowReactive",5],{"data":1},true,"/verify",1796297087204]</script><p>1796297087204</p>'
const SHELL = '<script type="application/json" data-nuxt-data="nuxt-app" data-ssr="false" id="__NUXT_DATA__">[{"prerenderedAt":1,"serverRendered":2},1796297130926,false]</script>'
const PAYLOAD = '[{"data":1,"prerenderedAt":3},["ShallowReactive",2],{},1796297087183]'

test('the prerender time in a page, a shell and a payload becomes the given time', () => {
  const at = 1764720000000
  assert.equal(
    pinPrerenderedAt(PAGE, at),
    PAGE.replace('"/verify",1796297087204]', `"/verify",${at}]`),
  )
  assert.equal(pinPrerenderedAt(SHELL, at), SHELL.replace('1796297130926', String(at)))
  assert.equal(pinPrerenderedAt(PAYLOAD, at), PAYLOAD.replace('1796297087183', String(at)))
})

test('text with no prerender time is left as it is', () => {
  const html = '<script>window.x=1</script><p>"prerenderedAt"</p>'
  assert.equal(pinPrerenderedAt(html, 1), html)
})
