import { copyFile, mkdir, readdir } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'

const apiDirectory = new URL('../api/', import.meta.url)
const outputDirectory = new URL('../dist/api/', import.meta.url)
await mkdir(outputDirectory, { recursive: true })
for (const file of await readdir(apiDirectory)) {
  // Credentials stay on the server, outside of build output and source control.
  if (file.endsWith('.php') && file !== 'db_config.php') {
    await copyFile(new URL(file, apiDirectory), new URL(file, outputDirectory))
  }
}
console.log(`PHP endpoints copied to ${fileURLToPath(outputDirectory)}`)
