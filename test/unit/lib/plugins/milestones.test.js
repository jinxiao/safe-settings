const Milestones = require('../../../../lib/plugins/milestones')

describe('Milestones', () => {
  let github

  function configure (config, nop = false) {
    const log = { debug: jest.fn(), error: console.error }
    return new Milestones(nop, github, { owner: 'bkeepers', repo: 'test' }, config, log, [])
  }

  beforeEach(() => {
    github = {
      paginate: jest.fn().mockImplementation(() => Promise.resolve()),
      rest: {
        issues: {
          listMilestones: {
            endpoint: {
              merge: jest.fn().mockImplementation(() => {})
            }
          },
          createMilestone: jest.fn().mockImplementation(() => Promise.resolve()),
          deleteMilestone: jest.fn().mockImplementation(() => Promise.resolve()),
          updateMilestone: jest.fn().mockImplementation(() => Promise.resolve())
        }
      }
    }
    github.rest.issues.createMilestone.endpoint = jest.fn(params => ({ url: 'POST /repos/{owner}/{repo}/milestones', body: params }))
    github.rest.issues.deleteMilestone.endpoint = jest.fn(params => ({ url: 'DELETE /repos/{owner}/{repo}/milestones/{milestone_number}', body: params }))
    github.rest.issues.updateMilestone.endpoint = jest.fn(params => ({ url: 'PATCH /repos/{owner}/{repo}/milestones/{milestone_number}', body: params }))
  })

  describe('sync', () => {
    it('syncs milestones', async () => {
      github.paginate.mockReturnValueOnce(Promise.resolve([
        { title: 'no-change', description: 'no-change-description', due_on: null, state: 'open', number: 5 },
        { title: 'new-description', description: 'old-description', due_on: null, state: 'open', number: 2 },
        { title: 'new-state', description: 'FF0000', due_on: null, state: 'open', number: 4 },
        { title: 'remove-milestone', description: 'old-description', due_on: null, state: 'open', number: 1 }
      ]))

      const plugin = configure([
        { title: 'no-change', description: 'no-change-description', due_on: '2019-03-29T07:00:00Z', state: 'open' },
        { title: 'new-description', description: 'modified-description' },
        { title: 'new-state', state: 'closed' },
        { title: 'added' }
      ])

      await plugin.sync()

      expect(github.rest.issues.deleteMilestone).toHaveBeenCalledWith({
        owner: 'bkeepers',
        repo: 'test',
        milestone_number: 1
      })

      expect(github.rest.issues.createMilestone).toHaveBeenCalledWith({
        owner: 'bkeepers',
        repo: 'test',
        title: 'added'
      })

      expect(github.rest.issues.updateMilestone).toHaveBeenCalledWith({
        owner: 'bkeepers',
        repo: 'test',
        title: 'new-description',
        description: 'modified-description',
        milestone_number: 2
      })

      expect(github.rest.issues.updateMilestone).toHaveBeenCalledWith({
        owner: 'bkeepers',
        repo: 'test',
        title: 'new-state',
        state: 'closed',
        milestone_number: 4
      })

      expect(github.rest.issues.deleteMilestone).toHaveBeenCalledTimes(1)
      expect(github.rest.issues.updateMilestone).toHaveBeenCalledTimes(2)
      expect(github.rest.issues.createMilestone).toHaveBeenCalledTimes(1)
    })

    it('does not call mutating APIs in dry-run mode', async () => {
      github.paginate.mockReturnValueOnce(Promise.resolve([
        { title: 'remove-milestone', description: 'old-description', due_on: null, state: 'open', number: 1 }
      ]))

      const plugin = configure([
        { title: 'added', description: 'new-description', state: 'open' }
      ], true)

      const result = await plugin.sync()

      expect(github.rest.issues.deleteMilestone).not.toHaveBeenCalled()
      expect(github.rest.issues.createMilestone).not.toHaveBeenCalled()
      expect(github.rest.issues.updateMilestone).not.toHaveBeenCalled()
      expect(result.flat(3)).toEqual(
        expect.arrayContaining([
          expect.objectContaining({ plugin: 'Milestones' })
        ])
      )
    })
  })
})
