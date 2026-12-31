const paths = {
  edit: 'M13 5H5a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8M17 3l4 4M19 1l4 4-12 12-5 1 1-5Z',
  remove: 'M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7m4-7v7',
  check: 'M4 12l5 5L20 6',
  key: 'M14 13a6 6 0 1 0-3-3L2 19v3h5v-3h3v-3ZM17 7h.1',
  refresh: 'M21 4v6h-6M3 20v-6h6M5 8a8 8 0 0 1 15 1M4 15a8 8 0 0 0 15 1'
};
export default function ActionIcon({name}:{name:keyof typeof paths}){
  return <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round"><path d={paths[name]}/></svg>;
}
