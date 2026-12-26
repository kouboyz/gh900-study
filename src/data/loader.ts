import type { Question } from '../types/quiz'
import d1 from './questions/d1.json'
import d2 from './questions/d2.json'
import d3 from './questions/d3.json'
import d4 from './questions/d4.json'
import d5 from './questions/d5.json'
import d6 from './questions/d6.json'
import d7 from './questions/d7.json'

// Keep the same domain order as the iOS bundle and fail the build if a file
// goes missing. The case studies are separate from the mock exam pool.
export const QUESTIONS = [d1, d2, d3, d4, d5, d6, d7].flat() as Question[]
