# Trang nhạc in để minh họa: Khúc hoan ca (Beethoven, đã hết bản quyền)
import verovio, cairosvg
A="E1 E1 F1 G1|G1 F1 E1 D1|C1 C1 D1 E1|E1.5 D.5 D2"; B="E1 E1 F1 G1|G1 F1 E1 D1|C1 C1 D1 E1|D1.5 C.5 C2"
C="D1 D1 E1 C1|D1 E.5 F.5 E1 C1|D1 E.5 F.5 E1 D1|C1 D1 G2"
bars="|".join([A,B,C,B]).split("|"); T={.5:"eighth",1:"quarter",1.5:"quarter",2:"half"}
x=[]
for i,b in enumerate(bars):
    s=""
    if i==0: s="<attributes><divisions>2</divisions><key><fifths>0</fifths></key><time><beats>4</beats><beat-type>4</beat-type></time><clef><sign>G</sign><line>2</line></clef></attributes>"
    if i and i%4==0: s="<print new-system='yes'/>"
    ns=b.split()
    for k,n in enumerate(ns):
        d=float(n[1:]); bm=""
        if d==.5 and k+1<len(ns) and ns[k+1].endswith(".5") and not ns[k+1].endswith("1.5"): bm="<beam number='1'>begin</beam>"
        elif d==.5 and ns[k-1][1:]==".5": bm="<beam number='1'>end</beam>"
        s+=f"<note><pitch><step>{n[0]}</step><octave>{4 if not(n[0]=='G' and i==11) else 4}</octave></pitch><duration>{int(d*2)}</duration><type>{T[d]}</type>{'<dot/>' if d==1.5 else ''}{bm}</note>"
    if i==15: s+="<barline location='right'><bar-style>light-heavy</bar-style></barline>"
    x.append(f"<measure number='{i+1}'>{s}</measure>")
xml="<score-partwise version='4.0'><work><work-title>Khúc hoan ca</work-title></work><identification><creator type='composer'>L. van Beethoven</creator></identification><part-list><score-part id='P1'><part-name></part-name></score-part></part-list><part id='P1'>"+"".join(x)+"</part></score-partwise>"
open("khuc-hoan-ca.musicxml","w").write(xml.replace("</attributes>","</attributes><sound tempo='80'/>",1))
t=verovio.toolkit(); t.setOptions(dict(pageWidth=1700,pageHeight=2404,scale=78,breaks="encoded",footer="none",pageMarginTop=150,pageMarginLeft=90,pageMarginRight=90,spacingSystem=14,adjustPageHeight=False))
t.loadData(xml); svg=t.renderToSVG(1); cairosvg.svg2png(bytestring=svg.encode(),write_to='nhac.png',output_width=1700,background_color="white")
