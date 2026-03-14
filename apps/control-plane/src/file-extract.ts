import { execFile } from 'node:child_process'
import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { extname, join } from 'node:path'
import { promisify } from 'node:util'

const require = createRequire(import.meta.url)
const mammoth = require('mammoth') as typeof import('mammoth')
const pdfParse = require('pdf-parse') as (
  buffer: Buffer,
) => Promise<{ text?: string }>
const execFileAsync = promisify(execFile)

const SUPPORTED_TEXT_EXTENSIONS = new Set(['.json', '.md', '.txt'])
const SUPPORTED_BINARY_EXTENSIONS = new Set(['.doc', '.docx', '.pdf'])

export type ExtractedFileContent = {
  extractedText: string
  extractedTextPreview: string
  fileExtension: string
  fileTypeLabel: string
  warnings: string[]
}

export async function extractLessonContentFromFile({
  buffer,
  filename,
}: {
  buffer: Buffer
  filename: string
}): Promise<ExtractedFileContent> {
  const extension = extname(filename).toLowerCase()

  if (
    !SUPPORTED_TEXT_EXTENSIONS.has(extension) &&
    !SUPPORTED_BINARY_EXTENSIONS.has(extension)
  ) {
    throw new Error(
      'Unsupported file type. Use PDF, DOCX, DOC, TXT, MD, or JSON.',
    )
  }

  const extractedText = normalizeExtractedText(
    SUPPORTED_TEXT_EXTENSIONS.has(extension)
      ? buffer.toString('utf8')
      : await extractBinaryContent(buffer, filename, extension),
  )

  if (!extractedText) {
    throw new Error(
      'The uploaded file did not contain readable lesson text to compile.',
    )
  }

  const warnings =
    extension === '.pdf' || extension === '.doc' || extension === '.docx'
      ? [
          'Document extraction is heuristic. Review the derived seed before assigning it to learners.',
        ]
      : []

  return {
    extractedText,
    extractedTextPreview: extractedText.slice(0, 4000),
    fileExtension: extension,
    fileTypeLabel: describeExtension(extension),
    warnings,
  }
}

async function extractBinaryContent(
  buffer: Buffer,
  filename: string,
  extension: string,
) {
  if (extension === '.pdf') {
    const result = await pdfParse(buffer)

    return result.text ?? ''
  }

  if (extension === '.docx') {
    try {
      const result = await mammoth.extractRawText({ buffer })

      return result.value ?? ''
    } catch {
      return extractWithTextutil(buffer, filename)
    }
  }

  if (extension === '.doc') {
    return extractWithTextutil(buffer, filename)
  }

  return ''
}

async function extractWithTextutil(buffer: Buffer, filename: string) {
  if (process.platform !== 'darwin') {
    throw new Error(
      'Legacy .doc extraction currently requires macOS textutil or conversion to .docx.',
    )
  }

  const tempDirectory = await mkdtemp(join(tmpdir(), 'seedling-upload-'))
  const tempFilePath = join(tempDirectory, filename.replace(/[^\w.-]/g, '_'))

  try {
    await writeFile(tempFilePath, buffer)
    const { stdout } = await execFileAsync(
      'textutil',
      ['-convert', 'txt', '-stdout', tempFilePath],
      {
        encoding: 'utf8',
        maxBuffer: 12 * 1024 * 1024,
      },
    )

    return stdout
  } finally {
    await rm(tempDirectory, { force: true, recursive: true })
  }
}

function normalizeExtractedText(value: string) {
  return value
    .replace(/\r/g, '')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .replace(/[ \t]{2,}/g, ' ')
    .trim()
}

function describeExtension(extension: string) {
  switch (extension) {
    case '.doc':
      return 'Word document'
    case '.docx':
      return 'Word document'
    case '.json':
      return 'JSON brief'
    case '.md':
      return 'Markdown brief'
    case '.pdf':
      return 'PDF brief'
    default:
      return 'Text brief'
  }
}
