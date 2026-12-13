import { useReducer } from 'react'
import type { Railway } from '../rail/model'
import { readDraft } from './project'

type State = { railway: Railway; past: Railway[]; future: Railway[] }
type Action = { type: 'edit'; next: Railway } | { type: 'undo' } | { type: 'redo' }

function reduce(state: State, action: Action): State {
  if (action.type === 'edit') {
    if (JSON.stringify(state.railway) === JSON.stringify(action.next)) return state
    return { railway: action.next, past: [...state.past.slice(-39), state.railway], future: [] }
  }
  if (action.type === 'undo' && state.past.length) {
    return { railway: state.past.at(-1)!, past: state.past.slice(0, -1), future: [state.railway, ...state.future] }
  }
  if (action.type === 'redo' && state.future.length) {
    return { railway: state.future[0], past: [...state.past, state.railway], future: state.future.slice(1) }
  }
  return state
}

export function useHistory() {
  const [state, dispatch] = useReducer(reduce, null, () => ({ railway: readDraft(), past: [], future: [] }))
  return {
    railway: state.railway,
    canUndo: state.past.length > 0,
    canRedo: state.future.length > 0,
    change: (next: Railway) => dispatch({ type: 'edit', next }),
    undo: () => dispatch({ type: 'undo' }),
    redo: () => dispatch({ type: 'redo' }),
  }
}
