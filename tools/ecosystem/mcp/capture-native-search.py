#!/usr/bin/env python3
"""Run the proven native synthetic acceptance and capture only its exact search receipt."""
import importlib.util, json, pathlib, sys
here=pathlib.Path(__file__).resolve().parent
spec=importlib.util.spec_from_file_location('native_acceptance',here/'native-proc-acceptance.py')
native=importlib.util.module_from_spec(spec);spec.loader.exec_module(native)
seen=[]
original=native.search
def capture(mcp):
    result=original(mcp)
    seen.append(result)
    return result
native.search=capture
if len(sys.argv)!=3:sys.exit('usage: capture-native-search.py archive output')
native.main(pathlib.Path(sys.argv[1]).resolve(strict=True))
if len(seen)!=2 or seen[0].get('groups')!=seen[1].get('groups'):
    sys.exit('native restart result mismatch')
# Output belongs to this generated fixture only; never run with real project code.
with pathlib.Path(sys.argv[2]).open('x') as f:json.dump(seen[1],f)
print('NATIVE_SEARCH_RECEIPT_CAPTURED')
