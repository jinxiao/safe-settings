const { when } = require('jest-when')
const Variables = require('../../../../lib/plugins/variables')

describe('Variables', () => {
  let github
  const org = 'bkeepers'
  const repo = 'test'

  function fillVariables (variables = []) {
    return variables
  }

  function configure (nop) {
    const log = { debug: console.debug, error: console.error }
    const errors = []
    return new Variables(nop, github, { owner: org, repo }, [{ name: 'test', value: 'test' }], log, errors)
  }

  beforeEach(() => {
    github = {
      request: jest.fn().mockReturnValue(Promise.resolve(true))
    }
    github.request.endpoint = jest.fn((route, params) => ({
      url: route,
      body: params
    }))
  })

  it('sync', () => {
    const plugin = configure()

    when(github.request)
      .calledWith('GET /repos/:org/:repo/actions/variables', { org, repo })
      .mockResolvedValue({
        data: {
          variables: [
            fillVariables({
              variables: []
            })
          ]
        }
      });

    ['variables'].forEach(() => {
      when(github.request)
        .calledWith('GET /repos/:org/:repo/actions/variables', { org, repo })
        .mockResolvedValue({
          data: {
            variables: [{ name: 'DELETE_me', value: 'test' }]
          }
        })
    })

    when(github.request).calledWith('POST /repos/:org/:repo/actions/variables').mockResolvedValue({})

    return plugin.sync().then(() => {
      expect(github.request).toHaveBeenCalledWith('GET /repos/:org/:repo/actions/variables', { org, repo });

      ['variables'].forEach(() => {
        expect(github.request).toHaveBeenCalledWith('GET /repos/:org/:repo/actions/variables', { org, repo })
      })

      expect(github.request).toHaveBeenCalledWith(
        'DELETE /repos/:org/:repo/actions/variables/:variable_name',
        expect.objectContaining({
          org,
          repo,
          variable_name: 'DELETE_me'
        })
      )

      expect(github.request).toHaveBeenCalledWith(
        'POST /repos/:org/:repo/actions/variables',
        expect.objectContaining({
          org,
          repo,
          name: 'TEST',
          value: 'test'
        })
      )
    })
  })

  it('does not call mutating APIs in dry-run mode', () => {
    const plugin = configure(true)

    when(github.request)
      .calledWith('GET /repos/:org/:repo/actions/variables', { org, repo })
      .mockResolvedValue({
        data: {
          variables: [{ name: 'DELETE_ME', value: 'test' }]
        }
      })

    return plugin.sync().then(result => {
      expect(github.request).toHaveBeenCalledTimes(1)
      expect(github.request).toHaveBeenCalledWith('GET /repos/:org/:repo/actions/variables', { org, repo })
      expect(github.request).not.toHaveBeenCalledWith(
        'DELETE /repos/:org/:repo/actions/variables/:variable_name',
        expect.anything()
      )
      expect(github.request).not.toHaveBeenCalledWith(
        'POST /repos/:org/:repo/actions/variables',
        expect.anything()
      )
      expect(result.flat(3)).toEqual(
        expect.arrayContaining([
          expect.objectContaining({ plugin: 'Variables' })
        ])
      )
    })
  })
})
