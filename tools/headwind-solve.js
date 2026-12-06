#!/usr/bin/env node
import {readFile} from 'node:fs/promises';
import {solveLesson} from '../domain/headwind-lesson.js';

const lessonPath = process.argv[2];
if (!lessonPath) {
  console.error('用法：node tools/headwind-solve.js <lesson.json>');
  process.exit(64);
}

const lesson = JSON.parse(await readFile(lessonPath, {encoding: 'utf8'}));
const result = solveLesson(lesson);
console.log(JSON.stringify(result, null, 2));
process.exit(result.status === 'signed' ? 0 : 2);
