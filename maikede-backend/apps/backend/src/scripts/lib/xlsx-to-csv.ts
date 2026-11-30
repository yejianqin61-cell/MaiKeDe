import { inflateRawSync } from "node:zlib"

/**
 * Dependency-free `.xlsx` reader for the Phase B2 / R-3 batch import.
 *
 * Medusa 2.23.1 only parses text CSV (`@medusajs/core-flows` -> csvtojson) and
 * the workspace has no spreadsheet library installed. Instead of adding one,
 * this reads the first worksheet that looks like a product sheet straight out
 * of the OpenXML zip container using Node's built-in zlib, and returns CSV text
 * with the native template column names so the existing CSV pipeline and all of
 * its assertions stay untouched.
 *
 * Rows are joined with LF only: the native parser keeps a trailing CR attached
 * to the last cell of every CRLF line, which stored `usd\r` as a price currency
 * code (see docs/tasks/phase-b2/excel-import-run.md).
 *
 * Supported: shared strings, inline strings, plain/text/number cells, any row
 * and column order, empty cells, a title row above the header.
 * Not supported: formulas (their cached value is used), dates (raw serial
 * number), styles, and row gaps (empty rows are dropped).
 */

const END_OF_CENTRAL_DIRECTORY = 0x06054b50
const CENTRAL_DIRECTORY_ENTRY = 0x02014b50
const LOCAL_FILE_HEADER = 0x04034b50
const MAX_COMMENT_LENGTH = 65_535

type ZipEntry = {
  name: string
  method: number
  compressedSize: number
  localOffset: number
}

export type XlsxDecoded = {
  csv: string
  sheet: string
  rows: number
  columns: string[]
}

const findEndOfCentralDirectory = (buffer: Buffer): number => {
  const lowest = Math.max(0, buffer.length - 22 - MAX_COMMENT_LENGTH)
  for (let offset = buffer.length - 22; offset >= lowest; offset--) {
    if (buffer.readUInt32LE(offset) === END_OF_CENTRAL_DIRECTORY) {
      return offset
    }
  }
  throw new Error(
    "not an .xlsx/.zip container: end of central directory not found"
  )
}

const readCentralDirectory = (buffer: Buffer): Map<string, ZipEntry> => {
  const end = findEndOfCentralDirectory(buffer)
  const entryCount = buffer.readUInt16LE(end + 10)
  let offset = buffer.readUInt32LE(end + 16)
  const entries = new Map<string, ZipEntry>()

  for (let index = 0; index < entryCount; index++) {
    if (buffer.readUInt32LE(offset) !== CENTRAL_DIRECTORY_ENTRY) {
      throw new Error("corrupt .xlsx container: bad central directory entry")
    }
    const method = buffer.readUInt16LE(offset + 10)
    const compressedSize = buffer.readUInt32LE(offset + 20)
    const nameLength = buffer.readUInt16LE(offset + 28)
    const extraLength = buffer.readUInt16LE(offset + 30)
    const commentLength = buffer.readUInt16LE(offset + 32)
    const localOffset = buffer.readUInt32LE(offset + 42)
    const name = buffer.toString("utf8", offset + 46, offset + 46 + nameLength)
    entries.set(name, { name, method, compressedSize, localOffset })
    offset += 46 + nameLength + extraLength + commentLength
  }

  return entries
}

const readEntry = (buffer: Buffer, entry: ZipEntry): Buffer => {
  if (buffer.readUInt32LE(entry.localOffset) !== LOCAL_FILE_HEADER) {
    throw new Error(
      `corrupt .xlsx container: bad local file header for ${entry.name}`
    )
  }
  const nameLength = buffer.readUInt16LE(entry.localOffset + 26)
  const extraLength = buffer.readUInt16LE(entry.localOffset + 28)
  const start = entry.localOffset + 30 + nameLength + extraLength
  const data = buffer.subarray(start, start + entry.compressedSize)
  if (entry.method === 0) {
    return data
  }
  if (entry.method === 8) {
    return inflateRawSync(data)
  }
  throw new Error(
    `unsupported compression method ${entry.method} in ${entry.name}`
  )
}

const XML_ENTITIES: Record<string, string> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
}

const decodeXml = (value: string): string =>
  value.replace(
    /&(#x[0-9a-fA-F]+|#[0-9]+|[a-zA-Z]+);/g,
    (match: string, entity: string) => {
      if (entity.startsWith("#x") || entity.startsWith("#X")) {
        return String.fromCodePoint(parseInt(entity.slice(2), 16))
      }
      if (entity.startsWith("#")) {
        return String.fromCodePoint(parseInt(entity.slice(1), 10))
      }
      return XML_ENTITIES[entity] ?? match
    }
  )

const textContent = (xml: string): string => decodeXml(xml.replace(/<[^>]*>/g, ""))

const readSharedStrings = (
  buffer: Buffer,
  entries: Map<string, ZipEntry>
): string[] => {
  const entry = entries.get("xl/sharedStrings.xml")
  if (!entry) {
    return []
  }
  const xml = readEntry(buffer, entry).toString("utf8")
  const strings: string[] = []
  for (const match of xml.matchAll(/<si\b[^>]*>([\s\S]*?)<\/si>/g)) {
    strings.push(textContent(match[1]))
  }
  return strings
}

const columnIndexOf = (reference: string): number => {
  const letters = /^([A-Z]+)/.exec(reference)?.[1]
  if (!letters) {
    return -1
  }
  let index = 0
  for (const letter of letters) {
    index = index * 26 + (letter.charCodeAt(0) - 64)
  }
  return index - 1
}

const parseRow = (rowXml: string, sharedStrings: string[]): string[] => {
  const row: string[] = []
  for (const match of rowXml.matchAll(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
    const attributes = match[1] ?? ""
    const body = match[2] ?? ""
    const reference = /\br="([A-Z]+[0-9]+)"/.exec(attributes)?.[1] ?? ""
    const column = columnIndexOf(reference)
    if (column < 0) {
      continue
    }
    const type = /\bt="([^"]+)"/.exec(attributes)?.[1] ?? ""
    let value = ""
    if (type === "inlineStr") {
      const inline = /<is\b[^>]*>([\s\S]*?)<\/is>/.exec(body)
      value = inline ? textContent(inline[1]) : ""
    } else {
      const raw = /<v\b[^>]*>([\s\S]*?)<\/v>/.exec(body)?.[1] ?? ""
      value =
        type === "s" ? (sharedStrings[Number(raw)] ?? "") : decodeXml(raw)
    }
    while (row.length < column) {
      row.push("")
    }
    row[column] = value
  }
  return row
}

const parseSheet = (xml: string, sharedStrings: string[]): string[][] => {
  const rows: string[][] = []
  for (const match of xml.matchAll(/<row\b[^>]*>([\s\S]*?)<\/row>/g)) {
    rows.push(parseRow(match[1], sharedStrings))
  }
  return rows
}

const csvCell = (value: string): string =>
  /[",\r\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value

const toCsv = (rows: string[][]): string =>
  rows.map((row) => row.map(csvCell).join(",")).join("\n") + "\n"

const sheetOrder = (name: string): number =>
  Number(/(\d+)\.xml$/.exec(name)?.[1] ?? 0)

export const xlsxToCsv = (buffer: Buffer, sourceName: string): XlsxDecoded => {
  const entries = readCentralDirectory(buffer)
  const sharedStrings = readSharedStrings(buffer, entries)
  const sheets = [...entries.keys()]
    .filter((name) => /^xl\/worksheets\/sheet\d+\.xml$/.test(name))
    .sort((left, right) => sheetOrder(left) - sheetOrder(right))

  if (!sheets.length) {
    throw new Error(`${sourceName}: no worksheet found in the workbook`)
  }

  for (const sheet of sheets) {
    const entry = entries.get(sheet)
    if (!entry) {
      continue
    }
    const xml = readEntry(buffer, entry)
      .toString("utf8")
      .replace(/^\uFEFF/, "")
    const rows = parseSheet(xml, sharedStrings)
    const headerIndex = rows.findIndex((row) =>
      row.some((cell) => cell.trim().toLowerCase() === "product handle")
    )
    if (headerIndex < 0) {
      continue
    }
    const header = rows[headerIndex].map((cell) => cell.trim())
    const width = header.length
    const data = rows
      .slice(headerIndex + 1)
      .filter((row) => row.some((cell) => cell.trim() !== ""))
      .map((row) => {
        const padded = row.slice(0, width)
        while (padded.length < width) {
          padded.push("")
        }
        return padded
      })

    return {
      csv: toCsv([header, ...data]),
      sheet,
      rows: data.length,
      columns: header.filter((column) => column !== ""),
    }
  }

  throw new Error(
    `${sourceName}: no worksheet has a "Product Handle" header row`
  )
}
