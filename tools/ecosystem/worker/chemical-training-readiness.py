"""Unfitted numeric pipeline construction for SCC's existing Academy.
No fitting, optimization trials, model calls, exports or authority grants.
The existing numeric_feature_contract and free compute admission remain mandatory.
"""
import json
import sys

def prepare(rows):
    keys = {'n','sources','experiments','dose_basis','numeric_active','mineralogy_objects','clinker_mineralogy_objects'}
    if not isinstance(rows,list) or len(rows)!=1 or not isinstance(rows[0],dict) or set(rows[0])!=keys:
        raise ValueError('CCI_NUMERIC_PROJECTION_DENIED')
    row=rows[0]
    if any(type(v) is not int or not 0<=v<=10000000 for v in row.values()) or any(row[k]>row['n'] for k in keys-{'n'}):
        raise ValueError('CCI_NUMERIC_COUNT_DENIED')
    # Import existing packages; do not install anything or fit any estimators.
    import numpy as np
    import pandas as pd
    import sklearn
    import xgboost
    import catboost
    import shap
    import optuna
    from sklearn.compose import ColumnTransformer
    from sklearn.preprocessing import OneHotEncoder, StandardScaler
    from sklearn.pipeline import Pipeline
    from sklearn.dummy import DummyRegressor
    from sklearn.linear_model import Ridge
    from sklearn.model_selection import GroupKFold
    from xgboost import XGBRegressor
    from catboost import CatBoostRegressor
    numeric=['dosage_g_ton','active_fraction','clinker_fraction','C3S_pct','C2S_pct','C3A_pct','C4AF_pct']
    categorical=['cement_type','additive_identity','specimen_type','test_protocol','phase_method','scale']
    # The Academy validator must reject missing/unknown features and enforce timing before any fit.
    # Unknown categories are an out-of-domain hold, not silently extrapolated.
    def preprocessing():
        return ColumnTransformer([('numeric',StandardScaler(),numeric),('categorical',OneHotEncoder(handle_unknown='error'),categorical)],remainder='drop')
    models={
        'dummy':Pipeline([('prep',preprocessing()),('model',DummyRegressor(strategy='median'))]),
        'ridge':Pipeline([('prep',preprocessing()),('model',Ridge(alpha=1.0))]),
        'xgboost':Pipeline([('prep',preprocessing()),('model',XGBRegressor(n_estimators=100,max_depth=3,n_jobs=1,random_state=42,tree_method='hist'))]),
        'catboost':CatBoostRegressor(iterations=100,depth=4,thread_count=1,random_seed=42,verbose=False,allow_writing_files=False,cat_features=categorical)
    }
    folds=GroupKFold(n_splits=3)
    # Deliberately no study creation, fit, SHAP explainer construction or prediction.
    plan={'target':'paired_28d_strength_delta_MPa','featureColumns':numeric+categorical,
          'group':'verified_canonical_family','folds':folds.n_splits,
          'preconditions':['existing_academy_numeric_feature_contract','source_family_review','rights_and_expert_approval','pre_treatment_only','no_experiment_series_factory_batch_leakage','free_compute_quota_and_scoped_grant'],
          'explanation':{'tool':'SHAP','allowedAfter':'held_out_model_acceptance','causalInterpretation':False},
          'optimization':{'tool':'Optuna','allowedAfter':'independent_model_acceptance_and_verified_domain','costAllowed':False,'trialCount':0}}
    return {'contract':'cci_numeric_readiness_v1','state':'unfitted_pipeline_candidate','projection':row,
            'eligibleRowsUpperBound':min(row['n'],row['dose_basis'],row['numeric_active']),
            'modelsConstructed':list(models),'plan':plan,
            'versions':{'numpy':np.__version__,'pandas':pd.__version__,'sklearn':sklearn.__version__,'xgboost':xgboost.__version__,'catboost':catboost.__version__,'shap':shap.__version__,'optuna':optuna.__version__},
            'fitCalls':0,'modelCalls':0,'authorityWrites':0,'productionWrites':0,'trainingAllowed':False,'dispatchAllowed':False,'independentAcceptance':False,'releaseAllowed':False}
if __name__=='__main__':
    try:
        data=sys.stdin.buffer.read(16385)
        if len(data)>16384: raise ValueError('CCI_NUMERIC_INPUT_LIMIT')
        print(json.dumps(prepare(json.loads(data))))
    except (ValueError,TypeError,ImportError):
        print('CCI_NUMERIC_READINESS_DENIED_OR_DEPENDENCY_MISSING',file=sys.stderr)
        sys.exit(2)
