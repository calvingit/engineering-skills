const { begin, current } = require('./orders')
module.exports = class Panel {
  constructor(read, show) {
    this.read = read
    this.show = show
  }
  async select(id) {
    const ticket = begin(id)
    const value = await this.read(id)
    if (current(id, ticket)) this.show(value)
  }
}
