const KEY = 'lastRunId'

// a ultima run fica na sessao para as telas Skills e Contexto mostrarem o que foi carregado
export const saveLastRun = (id: string) => sessionStorage.setItem(KEY, id)
export const loadLastRun = () => sessionStorage.getItem(KEY)
