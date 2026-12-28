"""apps.json for the release. Usage: manifest.py <outDir> <version> <file.exe>..."""
import hashlib,json,os,sys
out,ver,*files=sys.argv[1:]; m={"launcher":{"version":ver},"apps":{}}
for f in files:
    b=os.path.basename(f); i=b.split("-")[1].lower()
    m["apps"][i]={"version":ver,"file":b,"size":os.path.getsize(f),"sha256":hashlib.file_digest(open(f,"rb"),"sha256").hexdigest()}
json.dump(m,open(os.path.join(out,"apps.json"),"w"),indent=1)
