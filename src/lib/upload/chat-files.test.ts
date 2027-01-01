import { describe, it, expect } from 'vitest'
import { readChatFiles } from './chat-files'

const chat = JSON.stringify([{ role: 'user', content: 'How does grid work?' }])
const reasonFor = async (name: string, content: string) => {
  const { uploads, failed } = await readChatFiles([new File([content], name)])
  expect(uploads).toEqual([])
  expect(failed).toHaveLength(1)
  expect(failed[0]).toMatchObject({ path: name, failed: true })
  return failed[0].reason
}

describe('readChatFiles', () => {
  it('says what is wrong with a file and what to do about it', async () => {
    expect(await reasonFor('cut.json', '[{"mapping":')).toMatch(/cut off.*new export/)
    expect(await reasonFor('package.json', '{"name":"my-app"}')).toMatch(/isn't a ChatGPT export.*conversations\.json/)
    expect(await reasonFor('blank.json', '[{"mapping":{}}]')).toMatch(/empty or damaged.*new export/)
    expect(await reasonFor('empty.json', ' ')).toMatch(/file is empty.*new export/)
    expect(await reasonFor('export.zip', 'PK')).toMatch(/Unzip it/)
  })

  it("explains a file the browser can't open", async () => {
    const file = new File([chat], 'cloud.json')
    file.text = () => Promise.reject(new DOMException('gone', 'NotReadableError'))
    const { failed } = await readChatFiles([file])
    expect(failed[0].reason).toMatch(/downloaded to this computer/)
  })

  it('keeps the good files when others fail, and reports every failure', async () => {
    const files = [new File(['{'], 'a.json'), new File([chat], 'good.json'), new File(['{}'], 'b.json')]
    const { uploads, failed } = await readChatFiles(files)
    expect(uploads.map(u => u.name)).toEqual(['good.json'])
    expect(failed.map(f => f.path)).toEqual(['a.json', 'b.json'])
  })
})
