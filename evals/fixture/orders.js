const versions = new Map()
exports.begin = key => {
  const v = (versions.get(key) || 0) + 1
  versions.set(key, v)
  return v
}
exports.current = (key, ticket) => versions.get(key) === ticket
