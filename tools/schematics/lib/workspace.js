'use strict';
/**
 * Reading angular.json — shared by `ng add` and `sources`, so both agree on
 * which project is an app, where its code lives and which stylesheet is global.
 */
const { SchematicsException } = require('@angular-devkit/schematics');
const { posix } = require('node:path');

function readJson(tree, path) {
  const buf = tree.read(path);
  if (!buf) return null;
  try {
    return JSON.parse(buf.toString('utf8'));
  } catch {
    throw new SchematicsException(`${path} is not valid JSON.`);
  }
}

function readWorkspace(tree) {
  const workspace = readJson(tree, '/angular.json');
  if (!workspace) throw new SchematicsException('No angular.json — run this inside an Angular workspace.');
  return workspace;
}

/** The project's build target, under either spelling angular.json allows. */
function buildTarget(project) {
  return project.architect?.build ?? project.targets?.build;
}

/** Where a project's files are: its root, and its source root (default `<root>/src`). */
function projectPaths(project) {
  const root = project.root || '';
  return { root, sourceRoot: project.sourceRoot || posix.join(root, 'src') };
}

/** The first global `.css` stylesheet the project's build lists, or null. */
function globalCss(project) {
  const styles = buildTarget(project)?.options?.styles ?? [];
  return styles.map((s) => (typeof s === 'string' ? s : s.input)).find((s) => /\.css$/.test(s)) ?? null;
}

/** The app `ng add` sets up, and where its files are. */
function resolveProject(tree, options) {
  const workspace = readWorkspace(tree);
  const name =
    options.project ||
    Object.keys(workspace.projects).find((p) => workspace.projects[p].projectType === 'application');
  const project = name && workspace.projects[name];
  if (!project) throw new SchematicsException(`No application project ${options.project ? `"${options.project}" ` : ''}in angular.json.`);
  const { root, sourceRoot } = projectPaths(project);
  return { name, root, sourceRoot, styles: globalCss(project) ?? posix.join(sourceRoot, 'styles.css') };
}

module.exports = { readJson, readWorkspace, buildTarget, projectPaths, globalCss, resolveProject };
