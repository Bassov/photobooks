import { stripProcessGitEnv } from '@albasov/ts-agent-rig/strip-git-env'
import { configureLocalFcNumRuns } from './unit-changed.mjs'

stripProcessGitEnv()
delete process.env.PHOTOBOOKS_CHECK_INNER
delete process.env.CHECK_VERBOSE
// Local scoped runs lower the default fast-check numRuns; CI keeps it.
configureLocalFcNumRuns(process.env)
