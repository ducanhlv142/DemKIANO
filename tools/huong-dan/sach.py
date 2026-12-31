# Dàn sách hướng dẫn: xem README.md cùng thư mục
import json, re, segno, os, shutil
D=os.path.dirname(os.path.abspath(__file__)); F=D+"/../../src/ui/stage/fonts"
M={**json.load(open(D+"/hinh/tap.json")),**json.load(open(D+"/hinh/anh.json"))}
URL="https://demkiano.demkiano.workers.dev"; DC="demkiano.demkiano.workers.dev"
R=os.path.join(D,"../..")
shutil.copy(R+"/public/brand/icon-512.png",D+"/hinh/icon.png")
open(D+"/hinh/logo.svg","w").write(open(R+"/src/ui/brand/kuvko-logo-horizontal-currentcolor.svg").read().replace("currentColor","#fff4ee"))
segno.make(URL,error="m").save(D+"/hinh/qr.svg",border=0,dark="#3a0714",scale=10)
def pic(name,marks=(),w=92,crop=(0,700),cls="phone",pad=5):
    """marks: (khóa hoặc [x,y,w,h], số, vị trí nhãn)"""
    k=w/390; y0,y1=crop; s=f'<div class="{cls}" style="width:{w}mm;height:{(y1-y0)*k:.2f}mm"><span class="im"><img src="hinh/{name}.jpg" style="top:{-y0*k:.2f}mm"></span>'
    for m in marks:
        r=M[name][m[0]] if isinstance(m[0],str) else m[0]; side=m[2] if len(m)>2 else "t"; p=m[3] if len(m)>3 else pad
        x,y,a,b=r[0]-p,r[1]-p-y0,r[2]+2*p,r[3]+2*p
        s+=f'<i class="ring" style="left:{x*k:.2f}mm;top:{y*k:.2f}mm;width:{a*k:.2f}mm;height:{b*k:.2f}mm"><b class="{side}">{m[1]}</b></i>'
    return s+"</div>"
B=lambda t:re.sub(r"\[(.+?)\]",r"<kbd>\1</kbd>",t)
st=lambda n,t,d="":B(f'<li><b class="n{"" if n else " o"}">{n}</b><div><strong>{t}</strong>{f"<p>{d}</p>" if d else ""}</div></li>')
ol=lambda *a:'<ol class="st">'+"".join(st(*x) for x in a)+"</ol>"
tip=lambda t:B(f'<div class="tip">{t}</div>')
P=[]
def page(id,title,body,lead="",cls=""): P.append((id,title,f'<section class="pg {cls}" id="{id}"><h1>{title}</h1>{f"<p class=lead>{lead}</p>" if lead else ""}{body}<footer><span>DemKIANO</span><b>@@</b></footer></section>'))
def side(ph,right): return f'<div class="side"><div>{ph}</div><div>{right}</div></div>'
def duo(a,b,below): return f'<div class="duo">{a}<span class="to">➜</span>{b}</div>{below}'

page("mo","Mở app",f'''<div class="open"><a href="{URL}"><img class="qr" src="hinh/qr.svg"></a><div>{ol(
 (1,"Mở máy ảnh trên điện thoại, soi vào ô vuông này."),(2,"Chạm vào dòng địa chỉ hiện ra trên màn hình."))}</div></div>
 <p class="big">Hoặc gõ địa chỉ này vào Safari hay Chrome:</p><p class="url"><a href="{URL}">{DC}</a></p>
 <p class="small">Đang đọc trên điện thoại thì chạm thẳng vào địa chỉ. App miễn phí, không cần lập tài khoản.</p>{tip("Định dùng lâu dài thì <b>làm trang 16 trước</b>, rồi hãy đưa bản nhạc vào.")}
 <h2>Cần gì, xem trang nào</h2>@@MUCLUC@@''')
page("giay","Đưa bản nhạc giấy vào app",duo(pic("dau",[("anh",1,"l",0)],w=62),pic("chon",[("chon",2,"t",0)],w=62),ol((1,"Ở màn hình đầu, chạm [Ảnh hoặc PDF]."),(2,"Chạm khung lớn, rồi chụp bản nhạc hoặc chọn ảnh, tệp PDF có sẵn."))+tip("<b>Chụp sao cho đọc được:</b> để tờ nhạc phẳng, đủ sáng, chụp thẳng từ trên xuống và lấy trọn trang. App đọc được bản in, chưa đọc được bản viết tay.")+tip("<b>Vòng xanh có số</b> trong hình là chỗ cần chạm hoặc cần nhìn. Số đó khớp với số ở lời hướng dẫn.")))
page("giay2","Chờ app đọc bản nhạc",duo(pic("trang",[("them",3,"r",2),("nhan",4,"t",2)],w=70),pic("docxong",[("phat",5,"l",2)],w=70),ol((3,"Có nhiều trang thì chạm [Thêm trang]. Một trang thì bỏ qua."),(4,"Chạm [Nhận dạng]."),(5,"Đọc xong, chạm nút tròn lớn để tập."))+tip("<b>Trong lúc chờ:</b> đừng khóa màn hình, đừng chuyển sang app khác. Mỗi trang thường mất nửa phút đến một phút rưỡi. <b>Lần đầu nên có Wi-Fi</b> vì app tải thêm khoảng 175 MB.")))
page("luu","Mở lại bài đã đưa vào",side(pic("daluu",[("bai",1,"l",0),("xoa",2,"r",-6)]),ol((1,"Chạm tên bài trong mục “Bài của bạn”.","App tự lưu bài đọc từ ảnh, không phải chụp lại."),(2,"Muốn xóa thì chạm thùng rác.","App hỏi lại một lần rồi mới xóa."))+tip("Bài nằm trong điện thoại này, không gửi đi đâu. Hãy giữ tờ nhạc hoặc ảnh gốc, phòng khi đổi máy.")),"Ở màn hình đầu, vuốt lên một chút sẽ thấy các bài của bạn.")
page("manhinh","Màn hình tập có gì",side(pic("dangtap",[("note",1,"l",2),([M["dangtap"]["den"][0],M["dangtap"]["den"][1],M["dangtap"]["den"][2],M["dangtap"]["den"][3]],2,"r",3),([118,158,38,46],3,"b",1),("dung",4,"t",3),("ve",5,"l",-2)]),ol(
 (1,"Tên nốt đang chơi","Số đi kèm cho biết nốt trầm hay cao. Số lớn là nốt cao."),(2,"Đèn nhịp","Đèn sáng lần lượt 1, 2, 3, 4."),(3,"Vạch cam","Chạy theo nhạc, chỉ đúng nốt đang chơi."),(4,"Nút tròn lớn","Chạm để dừng. Chạm lần nữa để chạy tiếp."),(5,"Mũi tên","Quay về màn hình đầu."))))
page("dung","Dừng, chạy tiếp, làm lại",'<div class="wide">'+pic("dung",[("tiep",1,"b",2),("dau",2,"t",-4),([90,590,205,30],3,"t",2),([342,588,36,42],4,"t",0)],w=178,crop=(545,700),cls="crop")+"</div>"+ol(
 (1,"Chạy hoặc dừng","Hình tam giác là đang dừng, chạm để chạy. Hình hai gạch là đang chạy, chạm để dừng."),(2,"Về đầu","Tập lại từ đầu đoạn."),(3,"Kéo chấm trắng","Tới chỗ khác trong bài."),(4,"Tập lặp lại","Có chấm vàng ở dưới là app tự chơi lại khi hết đoạn. Chạm để bật hoặc tắt.")),"Các nút này nằm ở dưới cùng màn hình.")
page("cham","Nhanh quá thì chậm lại",duo(pic("sansang",[("tocdo",1,"t",0)],w=66),pic("tocdo",[("muc",2,"t",2),("cham",3,"l",2),("xong",4,"t",2)],w=66),ol((1,"Chạm [Tốc độ]."),(2,"Chạm [0.75x] để chậm lại một phần tư, [0.5x] là chậm một nửa."),(3,"Muốn chỉnh từng chút, chạm dấu trừ hoặc dấu cộng."),(4,"Chạm [Xong]. Muốn về như cũ thì chạm [1x]."))+tip("Tập quen rồi, muốn nhanh hơn bản nhạc thì chọn [1.25x] tới [2x].")))
page("doan","Tập từng đoạn ngắn",duo(pic("sansang",[("doan",1,"t",0)],w=70),pic("doan",[("tubox",2,"l",5),("denbox",3,"r",5),("xong",4,"t",2)],w=70),ol((1,"Chạm [Đoạn]."),(2,"Ở mục Từ ô, chạm dấu trừ hoặc dấu cộng để chọn chỗ bắt đầu."),(3,"Ở mục Đến ô, chọn chỗ kết thúc."),(4,"Chạm [Xong]. Muốn tập hết bài thì chạm [Tập cả bài]."))+tip("<b>Một ô</b> là khoảng giữa hai vạch đứng trên bản nhạc.")))
page("cach","Chọn cách tập",side(pic("cach",[("dan",1,"l",0),("mau",2,"r",0),("xong",3,"t",0)]),ol((1,"Dẫn nhịp","App chơi cùng bạn từ đầu tới cuối. Hợp khi đã thuộc bài."),(2,"Mẫu rồi tập","App chơi một lượt cho bạn nghe, rồi tới bạn. Hợp khi mới học bài."),(3,"Chọn rồi chạm [Xong]."))+tip("Các mục bên dưới có thể để nguyên.")),"Chạm <kbd>Cách tập</kbd> ở dưới màn hình để mở bảng này.")
def hud(n,t,d): return f'<div class="hud">{pic(n,w=116,crop=(38,136),cls="crop")}<div><strong>{t}</strong><p>{d}</p></div></div>'
page("luot","Khi nào tới lượt bạn",hud("dem","Chuẩn bị","App đếm một, hai, ba, bốn để bạn bắt nhịp.")+hud("mau","Bạn nghe","App đàn mẫu và hát tên nốt. Bạn chỉ cần nghe.")+hud("ban","Bạn chơi","Tới bạn đàn hoặc hát. App vẫn gõ nhịp cho bạn theo.")+tip("App làm đi làm lại như vậy cho tới khi bạn chạm nút tròn lớn ở dưới để dừng."),"Dành cho cách <b>Mẫu rồi tập</b> và lúc tập bài mẫu. Nhìn dòng chữ vàng ở góc trên bên trái màn hình.")
page("tieng","Chỉnh tiếng to nhỏ",side(pic("am",[("keo",1,"r",0),("gdem",2,"l",0),("giong",3,"r",0),("xong",4,"t",0)]),ol((1,"Kéo sang phải là to, sang trái là nhỏ."),(2,"Chạm hình tròn để tắt hẳn một loại tiếng.","Chạm lần nữa để bật lại."),(3,"Đổi giọng hát.","Có giọng nữ, giọng nam, giọng trẻ. Chạm hình tam giác để nghe thử, chạm [Chọn] để dùng."),(4,"Chạm [Xong]."))),"Chạm <kbd>Âm thanh</kbd> ở dưới màn hình. <b>Xướng âm</b> là tiếng hát tên nốt.")
page("to","Nốt nhạc nhỏ quá, khó nhìn",duo(pic("sansang",[("chinh",1,"t",-4)],w=70),pic("chinh",[("tab",2,"t",2),("co",3,"r",2),("luu",4,"t",2)],w=70),ol((1,"Chạm hình hai thanh gạt ở góc trên bên phải."),(2,"Chạm [Hiển thị]."),(3,"Ở mục Cỡ khuông nhạc, chạm [Lớn] hoặc [Rất lớn]."),(4,"Chạm [Lưu và đóng]."))+tip("Thấy nền chuyển động rối mắt? Cũng ở bảng này, mục Chuyển động nền, chọn [Nhẹ].")))
page("thu","Tập thử bài có sẵn",side(pic("dau",[("thu",1,"l",2)]),ol((1,"Chạm [Tập thử ngay].","App mở một bài có sẵn và tự chạy."),("","Vặn to tiếng điện thoại.","Bạn sẽ nghe tiếng gõ nhịp và tiếng hát tên nốt."),("","Nghe trước, rồi làm theo.","Trang 11 chỉ rõ lúc nào tới lượt bạn."))+tip("Muốn dừng thì chạm nút tròn lớn ở dưới.")))
page("bai","Đổi sang bài khác",duo(pic("sansang",[("ten",1,"t",-2)],w=80),pic("baimau",[("hai",2,"r",0)],w=80),ol((1,"Chạm tên bài ở trên cùng."),(2,"Chạm bài muốn tập, rồi chạm nút tròn lớn để chạy."))+tip("Mới bắt đầu thì chọn [Bài kiểm tra nhịp]. Bài này ngắn, chậm và chỉ có một dòng nhạc.")))
SHARE='<svg class="ic" viewBox="0 0 24 24"><path d="M12 15V3M8 6.500l4-3.500 4 3.500M8 10H6v11h12V10h-2"/></svg>'; DOTS='<svg class="ic dots" viewBox="0 0 24 24"><circle cx="12" cy="5" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="12" cy="19" r="2"/></svg>'
page("bieutuong","Để app ra ngoài màn hình",f'''<div class="os"><h2>iPhone, iPad</h2>{ol((1,"Mở app bằng Safari."),(2,f"Chạm nút Chia sẻ {SHARE}","Không thấy thì chạm nút ba chấm trước."),(3,"Kéo xuống, chọn [Thêm vào Màn hình chính]."),(4,"Chạm [Thêm]."))}</div>
 <div class="os"><h2>Điện thoại Android (Samsung, Oppo, Xiaomi…)</h2>{ol((1,"Mở app bằng Chrome."),(2,f"Chạm nút ba chấm {DOTS} ở góc trên bên phải."),(3,"Chọn [Thêm vào màn hình chính]."))}</div>
 <div class="icon"><img src="hinh/icon.png"><p>Sau đó bạn chỉ cần chạm hình này trên điện thoại. Hãy đưa bài nhạc vào sau khi mở app từ hình này, vì bài lưu ở Safari có thể không hiện ở đây.</p></div>''',"Làm một lần, từ sau chạm là mở, không phải gõ địa chỉ.")
qa=lambda q,a:f'<div class="qa"><h2>{q}</h2><p>{a}</p></div>'
page("hong","Gặp trục trặc thì làm gì",
 qa("Không nghe thấy tiếng","Vặn to tiếng khi app đang chạy. Trên iPhone, tắt chế độ im lặng. Thử ngắt tai nghe không dây.")+
 qa("Bị lạc, không biết đang ở đâu","Chạm chữ <kbd>Xong</kbd>, <kbd>Đóng</kbd> hoặc dấu <b>✕</b> để đóng bảng, rồi chạm mũi tên ở góc trên bên trái để về màn hình đầu.")+
 qa("Báo không đủ bộ nhớ khi đọc ảnh","Đóng các trang web và app khác, rồi đọc từng trang một. Đây là bộ nhớ lúc máy đang chạy, không cần xóa ảnh hay tệp.")+
 qa("App đọc sai vài nốt","Chụp lại rõ hơn, thẳng hơn. Hoặc chạm <kbd>Xem và sửa</kbd> ngay sau khi đọc xong, nhờ người biết nhạc sửa giúp.")+
 qa("Hiện “Có bản mới”","Chạm <kbd>Cập nhật</kbd>. Bài đã lưu vẫn còn.")+
 qa("Mất mạng","Vẫn tập được bài mẫu và bài đã lưu, nếu trước đó màn hình đầu đã hiện “Sẵn sàng tập ngoại tuyến”."))
page("dan","Tờ nhớ nhanh",f'''<div class="quick"><div>{pic("sansang",[("ve","A","t",-3),("ten","B","t",-3),("chinh","C","t",-3),("doan","D","t",0),("tocdo","E","t",0),("phat","F","t",0),("cach","G","t",0),("am","H","t",0)],w=96)}</div>
 <table>{"".join(f"<tr><th>{a}</th><td>{b}</td></tr>" for a,b in [("A","Về màn hình đầu"),("B","Đổi bài"),("C","Nốt nhạc to hơn"),("D","Tập một đoạn"),("E","Chậm lại"),("F","Chạy, dừng"),("G","Nghe mẫu trước"),("H","Tiếng to nhỏ")])}</table></div>
 <div class="end"><img class="qr" src="hinh/qr.svg"><div><strong>Mở app</strong><p>Soi máy ảnh vào ô vuông, hoặc gõ</p><p class="url">{DC}</p></div></div>''',"In trang này ra, dán cạnh đàn.")

muc="<ul class=toc>"+"".join(f'<li><a href="#{i}"><span>{t}</span><b>{n+2}</b></a></li>' for n,(i,t,_) in enumerate(P) if n and i!="giay2")+"</ul>"
cover=f'''<section class="pg cover"><img class="logo" src="hinh/logo.svg"><h1>DemKIANO</h1><p class="sub">Hướng dẫn cho người mới</p><p class="what">Chụp bản nhạc giấy, app đếm nhịp, hát tên nốt và chơi mẫu cho bạn làm theo.</p>{pic("dangtap",w=100)}</section>'''
css='''@page{size:A4;margin:0}*{box-sizing:border-box;margin:0}
:root{--red:#6d1528;--ink:#241317;--blue:#0a5fd6}
body{font:19pt/1.42 "Be Vietnam Pro";color:var(--ink);-webkit-print-color-adjust:exact}
.pg{width:210mm;height:297mm;padding:15mm 16mm 0;position:relative;overflow:hidden;break-after:page;background:#fffdfa}
.pg:last-child{break-after:auto}
h1{font:600 36pt/1.15 "Lora";color:var(--red);margin-bottom:6mm;text-wrap:balance}h2{font:600 21pt/1.25 "Be Vietnam Pro";color:var(--red)}
strong,b{font-weight:600}.lead{font-size:20pt;margin:-2mm 0 8mm;text-wrap:pretty}strong,p{text-wrap:pretty}
footer{position:absolute;left:16mm;right:16mm;bottom:8mm;display:flex;justify-content:space-between;font-size:14pt;color:#6b5558}footer b{font-size:18pt;color:var(--red)}
.im{position:absolute;inset:0;overflow:hidden;border-radius:inherit}.phone,.crop{position:relative;background:#26070e;flex:none}.phone{border-radius:6mm;outline:1.6mm solid #17090c}.crop{border-radius:4mm}
.im img{position:absolute;left:0;width:100%}
.ring{position:absolute;border:1mm solid var(--blue);border-radius:3.2mm;box-shadow:0 0 0 .6mm #fff,inset 0 0 0 .5mm #fff}
.ring b{position:absolute;width:8.4mm;height:8.4mm;border-radius:50%;background:var(--blue);color:#fff;font:600 16pt/8.4mm "Be Vietnam Pro";text-align:center;box-shadow:0 0 0 .7mm #fff;font-style:normal}
.t{left:calc(50% - 4.2mm);bottom:calc(100% - .6mm)}.b{left:calc(50% - 4.2mm);top:calc(100% - .6mm)}.l{right:calc(100% - .6mm);top:calc(50% - 4.2mm)}.r{left:calc(100% - .6mm);top:calc(50% - 4.2mm)}
.st{list-style:none;padding:0;display:grid;gap:5.500mm}.st li{display:grid;grid-template-columns:11mm 1fr;gap:3.500mm}.st .n{width:11mm;height:11mm;border-radius:50%;background:var(--blue);color:#fff;text-align:center;font-size:20pt;line-height:11mm}
.n.o{width:3.5mm;height:3.5mm;margin:3mm 0 0 3.8mm}kbd{font:600 .94em "Be Vietnam Pro";background:#f3cb94;border-radius:2mm;padding:.2mm 2mm;white-space:nowrap}.st strong{display:block;padding-top:.8mm;line-height:1.35}.st p{margin-top:1mm}
.side{display:grid;grid-template-columns:92mm 1fr;gap:12mm;margin-top:2mm}.side .tip{margin-top:8mm}
.duo{padding-top:4mm;display:flex;justify-content:center;align-items:center;gap:4mm;margin:1mm 0 8mm}.to{font-size:26pt;color:var(--red);line-height:1}.duo+.st{gap:3.500mm}
.tip{background:#fbeeda;border-radius:4mm;padding:4mm 5mm;margin-top:6mm;font-size:18pt}
.hud{display:grid;grid-template-columns:116mm 1fr;gap:6mm;align-items:center;margin-bottom:12mm}.hud strong{font-size:25pt;color:var(--red);line-height:1.2}
.wide{margin:3mm 0 10mm}
.small{font-size:18pt;margin-top:2mm}.open{display:grid;grid-template-columns:56mm 1fr;gap:10mm;align-items:center}.qr{width:100%;display:block}.big{margin-top:7mm}.url{font-weight:600;font-size:23pt;color:var(--blue)}a{color:inherit;text-decoration:none}.url a{text-decoration:underline}
.pg#mo h2{margin:7mm 0 2mm}.toc{list-style:none;padding:0;columns:2;column-gap:10mm;font-size:15.500pt}.toc li{break-inside:avoid;border-bottom:.3mm solid #dccbc0}.toc a{display:flex;justify-content:space-between;padding:1.300mm 0;line-height:1.3}.toc b{color:var(--red)}
.os{margin-bottom:9mm}.os h2{margin-bottom:4mm}.os .st{gap:3.500mm}.ic{width:9mm;height:9mm;vertical-align:-2mm;fill:none;stroke:var(--blue);stroke-width:2;stroke-linecap:round;stroke-linejoin:round}.dots{fill:var(--blue);stroke:none}
.icon{display:grid;grid-template-columns:30mm 1fr;gap:7mm;align-items:center;background:#fbeeda;border-radius:4mm;padding:5mm}.icon img{width:30mm;border-radius:6.500mm}.icon p{font-size:18pt}
.qa{padding:0 0 4.200mm;margin-bottom:4.200mm;border-bottom:.3mm solid #dccbc0}.qa:last-of-type{border:0}.qa p{margin-top:1mm}
.quick{display:grid;grid-template-columns:96mm 1fr;gap:9mm;align-items:center;margin-top:9mm}table{border-collapse:collapse;width:100%}th{width:13mm;text-align:left;color:var(--blue);font-size:26pt}td{padding:4.200mm 0;font-size:20pt;line-height:1.25;font-weight:600}tr+tr{border-top:.3mm solid #dccbc0}
.end{display:grid;grid-template-columns:34mm 1fr;gap:7mm;align-items:center;margin-top:9mm}.end strong{font-size:22pt;color:var(--red)}.end .url{font-size:21pt}
.cover{background:#3a0714;color:#fff4ee;text-align:center;padding-top:17mm}.cover .logo{height:12mm}.cover h1{color:#f3cb94;font-size:66pt;margin:5mm 0 0}.sub{font-size:27pt;font-weight:600}.what{font-size:19pt;margin:4mm auto 8mm;max-width:158mm;text-wrap:balance}.cover .phone{margin:0 auto;outline-color:#f3cb94}
'''
ff="".join(f'@font-face{{font-family:"{n}";font-weight:{w};src:url("file://{os.path.abspath(F)}/{f}-{s}-{x}-normal.woff2");unicode-range:{u}}}' for n,f,x,w in [("Lora","lora","wght","400 700"),("Be Vietnam Pro","be-vietnam-pro","400","400 500"),("Be Vietnam Pro","be-vietnam-pro","600","600 900")] for s,u in [("vietnamese","U+102-103,U+110-111,U+128-129,U+168-169,U+1A0-1A1,U+1AF-1B0,U+300-301,U+303-304,U+306,U+308-309,U+31B,U+323,U+1EA0-1EF9"),("latin","U+20-7E,U+A0-FF,U+2013-2014,U+2018-201E,U+2026")])
h=f'<!doctype html><html lang="vi"><meta charset="utf-8"><title>Hướng dẫn dùng DemKIANO</title><style>{ff}{css}</style>'+cover+"".join(x.replace("@@MUCLUC@@",muc).replace("@@",str(n+2)) for n,(_,_,x) in enumerate(P))
open(D+"/sach.html","w").write(h)
