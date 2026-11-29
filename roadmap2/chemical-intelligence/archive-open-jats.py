import hashlib, json, pathlib, re, urllib.request, urllib.error, xml.etree.ElementTree as ET
SOURCES={"PMC12569029":"10.1038/s41598-025-21516-2","PMC12873329":"10.1038/s41598-026-35585-4","PMC13333852":"10.1038/s41598-026-46801-6","PMC12157291":"10.3390/polym17111583","PMC13766187":"10.3390/polym18212674"}
BASE="https://www.ebi.ac.uk/europepmc/webservices/rest/"
class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *args, **kwargs): return None
def inspect(data, pmc, doi):
    if not data or len(data)>2_000_000: raise ValueError("size")
    if re.search(br"<!ENTITY\s",data,re.I): raise ValueError("entity")
    root=ET.fromstring(data)
    if root.tag!="article" or root.find("body") is None or not "".join(root.find("body").itertext()).strip(): raise ValueError("missing_full_body")
    meta=root.find("front/article-meta")
    if meta is None: raise ValueError("metadata")
    ids={x.attrib.get("pub-id-type"): (x.text or "").strip() for x in meta.findall("article-id")}
    if ids.get("doi","").lower()!=doi.lower(): raise ValueError("doi_mismatch")
    if ids.get("pmc") not in (pmc,pmc[3:]) and ids.get("pmcid") not in (pmc,pmc[3:]): raise ValueError("pmc_mismatch")
    licenses=[]
    for x in meta.findall("permissions/license"):
        for y in x.iter():
            href=y.attrib.get("{http://www.w3.org/1999/xlink}href","")
            if re.fullmatch(r"https?://creativecommons\.org/licenses/by/(?:4\.0|3\.0|2\.5|2\.0)/?",href): licenses.append(href)
    if not licenses: raise ValueError("explicit_cc_by_missing")
    return {"pmcid":pmc,"doi":doi,"license":licenses[0],"url":BASE+pmc+"/fullTextXML","sha256":hashlib.sha256(data).hexdigest(),"bytes":len(data),"format":"JATS XML","scope":"article text; external figures/supplements not downloaded"}
def main():
    out=pathlib.Path("roadmap2/chemical-intelligence/archive"); out.mkdir(parents=True,exist_ok=True)
    manifest=out/"manifest.json"
    current=json.loads(manifest.read_text()) if manifest.exists() else {}
    opener=urllib.request.build_opener(NoRedirect())
    added=0
    for pmc,doi in SOURCES.items():
        if pmc in current and (out/(pmc+'.xml')).exists():
            if hashlib.sha256((out/(pmc+'.xml')).read_bytes()).hexdigest()!=current[pmc]['sha256']: raise ValueError('archive_integrity')
            continue
        try:
            with opener.open(BASE+pmc+"/fullTextXML",timeout=12) as response: data=response.read(2_000_001)
            record=inspect(data,pmc,doi)
            dest=out/(pmc+".xml")
            if dest.exists() and hashlib.sha256(dest.read_bytes()).hexdigest()!=record["sha256"]: raise ValueError("existing_archive_differs")
            if not dest.exists(): dest.write_bytes(data)
            current[pmc]=record; added+=1
            print("ARCHIVE_VERIFIED",pmc,record["bytes"],record["sha256"])
        except (ValueError,ET.ParseError,urllib.error.URLError,OSError) as err:
            print("ARCHIVE_BLOCKED",pmc,type(err).__name__)
    if added:
        manifest.write_text(json.dumps(current,indent=2,sort_keys=True)+"\n")
    print("VERIFIED_THIS_RUN",added)
    if added==0: raise SystemExit(1)
if __name__=="__main__": main()
