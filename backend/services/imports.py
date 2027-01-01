"""Convert template rows and JSON snapshots into a draft without persisting uploads."""
import csv
import json
from io import BytesIO, StringIO
from zipfile import ZipFile, BadZipFile
from openpyxl import Workbook, load_workbook
from openpyxl.styles import Font, PatternFill, Alignment
from openpyxl.utils import get_column_letter
from .companies import validate

HEADERS = ["company","budget","department","role","service","action","approved","current","priority",
           "permission_id","workflow","mandatory","control_id","control","cost"]
REQUIRED = set(HEADERS[:7])
EXAMPLE = [
    ["Harbour Foods",6000,"Finance","Controller","Invoices","read","yes","yes",0,"P01","Review invoices","no","C03","Reset shared access",1500],
    ["Harbour Foods",6000,"Finance","Accountant","Ledger","approve","yes","yes",0,"P02","Close accounts","yes","","",""],
    ["Harbour Foods",6000,"Operations","Assistant","Invoices","export","no","yes",8,"V01","","","C01","Remove invoice export",4000],
    ["Harbour Foods",6000,"Sales","Associate","Ledger","edit","no","yes",6,"V02","","","C02","Remove ledger edit",3000],
    ["Harbour Foods",6000,"Operations","Assistant","Invoices","export","no","yes",8,"V01","","","C03","Reset shared access",1500],
]


def integer(value, name):
    try:
        if type(value) is int or (type(value) is float and value.is_integer()) or str(value).isdigit():
            return int(value)
    except (ValueError,OverflowError):
        pass
    raise ValueError(f"Enter a whole number for {name}.")


def boolean(value, name):
    key = str(value).casefold()
    if key in ("1","yes","true","y"):
        return True
    if key in ("0","no","false","n"):
        return False
    raise ValueError(f"Use yes or no for {name}.")


def clean(v):
    return "" if v is None else v.strip() if isinstance(v,str) else v


def parse_rows(rows):
    headings = [str(clean(x)).casefold().replace(" ","_") for x in next(rows,())]
    while headings and not headings[-1]:
        headings.pop()
    missing = REQUIRED-set(headings)
    if missing:
        raise ValueError("Missing columns: "+", ".join(sorted(missing))+". Download a template to check the headers.")
    if set(headings)-set(HEADERS) or len(set(headings))!=len(headings):
        raise ValueError("Unexpected or repeated columns. Use the template headers and remove any extra columns.")
    roles, perms, tasks, controls = {}, {}, {}, {}
    name, budget = "", None
    for i, values in enumerate(rows,2):
        if i>2001:
            raise ValueError("Use at most 2,000 data rows.")
        vals = [clean(v) for v in values]
        if all(v=="" for v in vals):
            continue
        data = dict(zip(headings,vals))
        def val(key, default=""):
            v = data.get(key,"")
            return default if v=="" else v
        def label(key):
            return str(val(key))
        try:
            if any(v!="" for v in vals[len(headings):]):
                raise ValueError("There are more values than column headers.")
            if not name:
                name = label("company")
                budget = integer(val("budget"),"budget")
                if not name:
                    raise ValueError("Enter the company name on the first data row.")
            if str(val("company",name))!=name or integer(val("budget",budget),"budget")!=budget:
                raise ValueError("Use the same company name and budget throughout the file.")
            dept, role, service, action = [label(k) for k in ("department","role","service","action")]
            if not all((dept,role,service,action)):
                raise ValueError("Fill in department, role, service and action.")
            if role in roles and roles[role]["dept"]!=dept:
                raise ValueError(f"Role {role} belongs to two departments. Use distinct role names.")
            roles[role] = dict(name=role,dept=dept,icon="users")
            key = label("permission_id") or f"P{i-1:03d}"
            approved = boolean(val("approved"),"approved")
            current = boolean(val("current","yes"),"current")
            weight = integer(val("priority",5 if not approved and current else 0),"priority")
            if not 0<=weight<=100 or (current and not approved and weight==0):
                raise ValueError("Use 1 to 100 points for an active violation, otherwise 0.")
            p = dict(id=key,role=role,service=service,action=action,weight=weight,current=current,approved=approved)
            if key in perms and perms[key]!=p:
                raise ValueError(f"Conflicting permission details for {key}.")
            old_count = len(tasks)+len(controls)
            existing = key in perms
            perms[key]=p
            work = label("workflow")
            if work:
                if not approved or not current:
                    raise ValueError("Workflows require approved, current access.")
                must = boolean(val("mandatory","yes"),"mandatory")
                task=tasks.setdefault(work,dict(name=work,mandatory=must,needs=[]))
                if task["mandatory"]!=must:
                    raise ValueError(f"Conflicting mandatory flags for {work}.")
                if key not in task["needs"]:
                    task["needs"].append(key)
                    existing=False
            elif label("mandatory"):
                raise ValueError("Enter a workflow name or clear the mandatory flag.")
            code = label("control_id")
            if code or label("control") or label("cost"):
                if not code or not label("control"):
                    raise ValueError("Enter a control ID, control name and cost together.")
                cost = integer(val("cost"),"cost")
                if not 1<=cost<=10_000_000:
                    raise ValueError("Control cost must be between 1 and 10,000,000.")
                c = controls.setdefault(code,dict(id=code,name=label("control"),cost=cost,removes=[]))
                if c["name"]!=label("control") or c["cost"]!=cost:
                    raise ValueError(f"Conflicting names or costs for control {code}.")
                if key not in c["removes"]:
                    c["removes"].append(key)
                    existing=False
            if existing and old_count==len(tasks)+len(controls):
                raise ValueError(f"Duplicate permission row for {key}.")
        except ValueError as exc:
            raise ValueError(f"Row {i} — {exc}") from None
    if not perms:
        raise ValueError("No permission rows found.")
    return validate(dict(name=name,budget=budget,roles=list(roles.values()),permissions=list(perms.values()),
                         tasks=list(tasks.values()),controls=list(controls.values())))


def read_excel(raw):
    try:
        with ZipFile(BytesIO(raw)) as z:
            items = z.infolist()
            if len(items)>120 or sum(i.file_size for i in items)>12*1024*1024:
                raise ValueError("Workbook is too large. Use the one-sheet template.")
        book = load_workbook(BytesIO(raw),read_only=True,keep_links=False,data_only=False)
        try:
            if len(book.sheetnames)!=1 or not book.worksheets:
                raise ValueError("Upload a single worksheet using the CyberTwin template.")
            sheet=book.worksheets[0]
            if (sheet.max_column or 0)>40 or (sheet.max_row or 0)>2001:
                raise ValueError("Use a single sheet with up to 2,000 data rows and the template columns.")
            def rows():
                for i,row in enumerate(sheet.iter_rows(),1):
                    if any(c.data_type in ("f","e") for c in row):
                        raise ValueError(f"Row {i} — replace formulas and spreadsheet errors with plain values.")
                    yield [c.value for c in row]
            return parse_rows(rows())
        finally:
            book.close()
    except ValueError:
        raise
    except Exception as exc:
        raise ValueError("Cannot read this Excel file. Upload a plain .xlsx workbook using the template.") from exc


def preview(fmt, raw):
    if fmt=="xlsx":
        return read_excel(raw)
    try:
        text=raw.decode("utf-8-sig")
        if fmt=="csv":
            return parse_rows(csv.reader(StringIO(text,newline=""),strict=True))
        if fmt=="json":
            obj=json.loads(text)
            if isinstance(obj,dict):
                obj=obj.get("scenario", obj.get("snapshot",obj))
            return validate(obj)
    except (UnicodeError,json.JSONDecodeError,csv.Error,RecursionError):
        raise ValueError("Cannot read the file. Check the template and save CSV or JSON as UTF-8.") from None
    raise ValueError("Choose an .xlsx, .csv or .json file.")


def template(fmt):
    if fmt=="xlsx":
        book=Workbook()
        sheet=book.active
        sheet.title="Company"
        sheet.append(HEADERS)
        for row in EXAMPLE:
            sheet.append(row)
        sheet.freeze_panes="C2"
        sheet.auto_filter.ref=sheet.dimensions
        sheet.row_dimensions[1].height=24
        for i,cell in enumerate(sheet[1],1):
            cell.fill=PatternFill("solid",fgColor="133549")
            cell.font=Font(color="FFFFFF",bold=True)
            cell.alignment=Alignment(vertical="center")
            sheet.column_dimensions[get_column_letter(i)].width=max(len(str(r[i-1])) for r in [HEADERS]+EXAMPLE)+5
        output=BytesIO()
        book.save(output)
        return output.getvalue(),"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
    if fmt=="csv":
        out=StringIO(newline="")
        csv.writer(out).writerows([HEADERS]+EXAMPLE)
        return out.getvalue().encode("utf-8-sig"),"text/csv"
    if fmt=="json":
        return json.dumps(parse_rows(iter([HEADERS]+EXAMPLE)),indent=2).encode(),"application/json"
    raise ValueError("Unknown template format.")
