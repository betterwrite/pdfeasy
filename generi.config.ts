export default {
  repository: 'https://github.com/betterwrite/pdfeasy',
  silent: false,
  commits: 'conventional-commits',
  tag: true,
  version: true,
  push: true,
  publish: false,
  release: false,
  prerelease: 'beta',
  exclude: [' typo'],
  packagePath: 'package.json',
  lernaPath: 'lerna.json',
}
