import pyarrow.parquet as pq, json, sys
pf = pq.ParquetFile(sys.argv[1]); print(pf.schema_arrow); print(pf.metadata.num_rows, pf.metadata.num_row_groups)
t = pf.read(columns=['id','reciter','style','duration_s','recited_words','repeat_events','truth','segments','description']).to_pylist()
meta = {}
for r in t:
    print(r['id'], r['style'], round(r['duration_s']), r['recited_words'], r['repeat_events'], len(r['segments']), (r['description'] or '')[:150])
    meta[r['id']] = {'truth': r['truth'], 'segments': r['segments'], 'style': r['style'], 'dur': r['duration_s']}
json.dump(meta, open(sys.argv[2], 'w'), ensure_ascii=False)
