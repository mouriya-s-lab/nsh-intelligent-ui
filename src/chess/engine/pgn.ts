type Node = {
  move?: string
  comment?: string
  variations: Node[]
}

const tag = /\[[ \t\r\n]*([a-zA-Z]+)[ \t\r\n]*"([^"]*)"[ \t\r\n]*\]/y
const spaces = /[ \t\r\n]*/y
const moveNumber = /[0-9]*\.[ \t\r\n]*\.*/y
const san = /(?:O-O-O|O-O|0-0-0|0-0|[a-zA-Z][a-zA-Z1-8=\-]+)[+#]?/y
const annotation = /[!?]{1,2}/y
const nag = /[ \t\r\n]*\$[0-9]+/y
const variation = /[ \t\r\n]*\(/y
const marker = /1-0|0-1|1\/2-1\/2|\*/y
const braceComment = /\{([^}]*)\}/y
const lineComment = /;([^\r\n]*)/y

export function parse(input: string) {
  let at = 0

  function take(pattern: RegExp) {
    pattern.lastIndex = at
    const match = pattern.exec(input)
    if (match) at = pattern.lastIndex
    return match
  }

  function invalid(expected: string): never {
    throw new SyntaxError(`Invalid PGN at offset ${at}: expected ${expected}`)
  }

  function comment() {
    if (input[at] === '{') {
      const match = take(braceComment) ?? invalid('closing }')
      return match[1].replace(/[\r\n]+/g, ' ')
    }
    return take(lineComment)?.[1].trim()
  }

  function line() {
    const root: Node = { comment: comment(), variations: [] }
    let last = root
    for (;;) {
      const start = at
      take(spaces)
      take(moveNumber)
      take(spaces)
      const move = take(san)
      if (!move) {
        at = start
        return { root, last }
      }
      take(annotation)
      while (take(nag)) continue
      take(spaces)
      const child: Node = { move: move[0], comment: comment(), variations: [] }
      last.variations.push(child)
      while (take(variation)) {
        last.variations.push(line().root)
        take(spaces)
        if (input[at] !== ')') invalid('closing )')
        at++
      }
      last = child
    }
  }

  const tags: [string, string][] = []
  take(spaces)
  while (input[at] === '[') {
    const match = take(tag) ?? invalid('a PGN tag pair')
    tags.push([match[1], match[2]])
    take(spaces)
  }
  const { root, last } = line()
  take(spaces)
  const result = take(marker)?.[0]
  if (result) {
    take(spaces)
    const finalComment = comment()
    if (finalComment) last.comment = finalComment
    take(spaces)
  }
  if (at !== input.length) invalid('a move, result or end of input')
  return { headers: Object.fromEntries(tags), root, result }
}
