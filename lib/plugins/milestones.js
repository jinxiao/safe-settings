const Diffable = require('./diffable')
const NopCommand = require('../nopcommand')

module.exports = class Milestones extends Diffable {
  constructor (...args) {
    super(...args)

    if (this.entries) {
      this.entries.forEach(milestone => {
        milestone.name = milestone.title
        if (milestone.due_on) {
          delete milestone.due_on
        }
      })
    }
  }

  find () {
    const options = this.github.rest.issues.listMilestones.endpoint.merge(Object.assign({ per_page: 100, state: 'all' }, this.repo))
    return this.github.paginate(options).then(milestones => {
      return milestones.map(milestone => Object.assign({}, milestone, { name: milestone.title }))
    })
  }

  comparator (existing, attrs) {
    return existing.name === attrs.name
  }

  changed (existing, attrs) {
    return existing.description !== attrs.description || existing.state !== attrs.state
  }

  update (existing, attrs) {
    const { owner, repo } = this.repo
    const params = this.withoutName(Object.assign({ milestone_number: existing.number }, attrs, { owner, repo }))

    if (this.nop) {
      return Promise.resolve([
        new NopCommand(this.constructor.name, this.repo, this.endpointFor('updateMilestone', params), 'Update milestone')
      ])
    }
    return this.github.rest.issues.updateMilestone(params)
  }

  add (attrs) {
    const { owner, repo } = this.repo
    const params = this.withoutName(Object.assign({}, attrs, { owner, repo }))

    if (this.nop) {
      return Promise.resolve([
        new NopCommand(this.constructor.name, this.repo, this.endpointFor('createMilestone', params), 'Create milestone')
      ])
    }
    return this.github.rest.issues.createMilestone(params)
  }

  remove (existing) {
    const { owner, repo } = this.repo
    const params = Object.assign({ milestone_number: existing.number }, { owner, repo })

    if (this.nop) {
      return Promise.resolve([
        new NopCommand(this.constructor.name, this.repo, this.endpointFor('deleteMilestone', params), 'Delete milestone')
      ])
    }
    return this.github.rest.issues.deleteMilestone(params)
  }

  endpointFor (method, params) {
    if (typeof this.github.rest.issues[method].endpoint === 'function') {
      return this.github.rest.issues[method].endpoint(params)
    }
    return null
  }

  withoutName (attrs) {
    const params = Object.assign({}, attrs)
    delete params.name
    return params
  }
}
