import json, sys
from rdkit import Chem, rdBase
from rdkit.Chem import Descriptors, rdMolDescriptors

def calculate(row):
    if not isinstance(row, dict) or row.get('id') != '4df397ad-9a0d-49dd-9976-ebd54ef96771' or row.get('name') != 'DEIPA (81% reagent; ZKG 2025)' or row.get('chemical_name') != 'Diethanolisopropanolamine' or row.get('chemical_family') != 'alkanolamine' or row.get('cas_number') not in (None, '6712-98-7'):
        raise ValueError('CCI_DEIPA_IDENTITY_DENIED')
    mol = Chem.MolFromSmiles('CC(CN(CCO)CCO)O')
    formula = rdMolDescriptors.CalcMolFormula(mol)
    key = Chem.MolToInchiKey(mol)
    mw = Descriptors.MolWt(mol)
    if formula != 'C7H17NO3' or key != 'ZFECCYLNALETDE-UHFFFAOYSA-N' or abs(mw-163.21) > 0.02:
        raise ValueError('CCI_DEIPA_REFERENCE_MISMATCH')
    return {'contract':'cci_deipa_reference_v1','rawMaterialId':row['id'],'referenceScope':'pure_molecule_only','cid':97712,'cas':'6712-98-7','formula':formula,'inchiKey':key,'molecularWeight':round(mw,3),'tpsa':round(rdMolDescriptors.CalcTPSA(mol),3),'hbd':rdMolDescriptors.CalcNumHBD(mol),'hba':rdMolDescriptors.CalcNumHBA(mol),'rdkitVersion':rdBase.rdkitVersion,'source':'https://pubchem.ncbi.nlm.nih.gov/compound/97712','activeFractionVerified':False,'supplierGradeVerified':False,'releaseAllowed':False,'modelCalls':0,'authorityWrites':0,'productionWrites':0}

if __name__ == '__main__':
    try:
        raw = sys.stdin.buffer.read(16385)
        if len(raw)>16384: raise ValueError('CCI_DEIPA_INPUT_LIMIT')
        print(json.dumps(calculate(json.loads(raw))))
    except (ValueError, TypeError, KeyError):
        print('CCI_DEIPA_INPUT_OR_REFERENCE_DENIED',file=sys.stderr)
        sys.exit(2)
