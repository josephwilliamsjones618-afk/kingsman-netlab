/* KINGSMAN NetLab - IOS-style router engine. KIOS(hostname, sink) returns one router's CLI + config state. */
(function(g){
function KIOS(host,sink){
var D={host:host,secret:'',ifs:{},pools:{},excl:[],routes:[],ospf:null,tel:{me:0,dn:0,src:'',port:2000},dn:{},eph:{},bind:[],dns:[]};
['GigabitEthernet0/0','GigabitEthernet0/1','Serial0/0/0'].forEach(function(n){D.ifs[n]={ip:'',mask:'',up:false,desc:''}});
var mode='user',ctx={},hist=[],hi=0;
function print(s){sink(String(s))}
var P={user:'>',priv:'#',config:'(config)#',if:'(config-if)#',dhcp:'(dhcp-config)#',ospf:'(config-router)#',tel:'(config-telephony)#',edn:'(config-ephone-dn)#',eph:'(config-ephone)#'};
function promptText(){return D.host+P[mode]+' '}
/* ip helpers */
function vip(s){var p=(s||'').split('.');return p.length==4&&p.every(function(x){return /^\d{1,3}$/.test(x)&&+x<256})}
function i2n(s){return s.split('.').reduce(function(a,x){return a*256+ +x},0)}
function n2i(n){return [n>>>24&255,n>>>16&255,n>>>8&255,n&255].join('.')}
function plen(m){var n=i2n(m),c=0;while(n&&c<32){n=(n<<1)>>>0;c++}return c}
function vmask(m){if(!vip(m))return false;var n=i2n(m),f=false;for(var i=31;i>=0;i--){var b=n>>>i&1;if(!b)f=true;else if(f)return false}return true}
function net(a,m){return n2i((i2n(a)&i2n(m))>>>0)}
function nif(a){var s=a.replace(/\s+/g,'').toLowerCase(),m;if(m=s.match(/^(?:gigabitethernet|gigabit|gig|gi|g)(\d+\/\d+)$/))return 'GigabitEthernet'+m[1];if(m=s.match(/^(?:serial|ser|se|s)(\d+\/\d+\/\d+)$/))return 'Serial'+m[1];return null}
/* command table */
var C={user:[],priv:[],config:[],if:[],dhcp:[],ospf:[],tel:[],edn:[],eph:[]};
function add(modes,p,f,o){modes.split(',').forEach(function(m){var parts=p.split(' ');C[m].push({p:parts,f:f,o:o||0,v:/\.\.\.>$/.test(parts[parts.length-1])})})}
var ISPH=function(w){return w[0]=='<'};
/* show commands */
var SH='user,priv';
add(SH,'show version',function(){print('KINGSMAN NetLab IOS-style Software, Simulated Router (sim-2900)\nSimulation build 1.0, educational use\n\n'+D.host+' uptime is 0 minutes\n3 Gigabit/Serial interfaces simulated\nConfiguration register is 0x2102')});
add(SH,'show clock',function(){var d=new Date(),z=function(n,w){n=String(n);while(n.length<(w||2))n='0'+n;return n},tz=d.toLocaleTimeString('en-US',{timeZoneName:'short'}).split(' ').pop(),dy=['Sun','Mon','Tue','Wed','Thu','Fri','Sat'][d.getDay()],mo=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'][d.getMonth()];print('*'+z(d.getHours())+':'+z(d.getMinutes())+':'+z(d.getSeconds())+'.'+z(d.getMilliseconds(),3)+' '+tz+' '+dy+' '+mo+' '+d.getDate()+' '+d.getFullYear())});
add(SH,'show ip interface brief',function(){print('Interface                  IP-Address      OK? Method Status                Protocol');Object.keys(D.ifs).forEach(function(n){var i=D.ifs[n];print(pad(n,26)+pad(i.ip||'unassigned',16)+'YES '+pad(i.ip?'manual':'unset',7)+pad(i.up?'up':'administratively down',22)+(i.up?'up':'down'))})});
add(SH,'show ip route',function(){print('Codes: C - connected, L - local, S - static, O - OSPF\n\nGateway of last resort is '+(D.routes.some(function(r){return r.n=='0.0.0.0'})?D.routes.filter(function(r){return r.n=='0.0.0.0'})[0].nh:'not set')+'\n');Object.keys(D.ifs).forEach(function(n){var i=D.ifs[n];if(i.ip&&i.up){print('C        '+net(i.ip,i.mask)+'/'+plen(i.mask)+' is directly connected, '+n);print('L        '+i.ip+'/32 is directly connected, '+n)}});D.routes.forEach(function(r){print('S        '+r.n+'/'+plen(r.m)+' [1/0] via '+r.nh)})});
add(SH,'show ip dhcp binding',function(){print('IP address       Client-ID/Hardware address    Lease expiration');if(!D.bind.length)return;D.bind.forEach(function(b){print(pad(b.ip,17)+pad(b.mac,30)+'Infinite (lab)')})});
add(SH,'show ip dhcp pool',function(){var k=Object.keys(D.pools);if(!k.length)return print('');k.forEach(function(n){var p=D.pools[n];print('Pool '+n+' :\n Current index        : '+D.bind.length+'\n Network              : '+(p.net||'not set')+'/'+(p.mask?plen(p.mask):'?')+'\n Default router       : '+(p.gw||'not set')+'\n DNS server           : '+(p.dns||'not set')+'\n')})});
add(SH,'show telephony-service',function(){if(!D.tel.src)return print('CONFIG (Unknown)\n=====================\nTelephony service is not configured.');print('CONFIG (Version=sim)\n=====================\nip source-address '+D.tel.src+' port '+D.tel.port+'\nmax-ephones '+D.tel.me+'\nmax-dn '+D.tel.dn)});
add(SH,'show ephone',function(){var k=Object.keys(D.eph);if(!k.length)return print('No ephones configured.');k.forEach(function(n){var e=D.eph[n];print('ephone-'+n+'  Mac:'+(e.mac||'unset')+'  State: UNREGISTERED\n  button '+(e.btn||'none'))})});
add(SH,'show ephone-dn',function(){var k=Object.keys(D.dn);if(!k.length)return print('No ephone-dns configured.');k.forEach(function(n){print('ephone-dn '+n+'  number '+(D.dn[n].num||'unset')+'  name '+(D.dn[n].name||'unset'))})});
add('priv','show running-config',function(){print('Building configuration...\n\n'+runcfg())});
add('priv','show startup-config',function(){print(D.saved?D.saved:'startup-config is not present')});
add('priv','write memory',function(){D.saved=runcfg();print('Building configuration...\n[OK]')});
add('priv','copy running-config startup-config',function(){D.saved=runcfg();print('Destination filename [startup-config]?\nBuilding configuration...\n[OK]')});
add('user,priv','ping <ip>',function(a){if(!vip(a[0]))return print('% Unrecognized host or address, or protocol not running.');var own=Object.keys(D.ifs).some(function(n){return D.ifs[n].ip==a[0]&&D.ifs[n].up})||(typeof KIOS.reach=='function'&&KIOS.reach(api,a[0]));print('Type escape sequence to abort.\nSending 5, 100-byte ICMP Echos to '+a[0]+', timeout is 2 seconds:\n'+(own?'!!!!!\nSuccess rate is 100 percent (5/5), round-trip min/avg/max = 1/1/2 ms':'.....\nSuccess rate is 0 percent (0/5)'))});
add('priv','dhcp-client <mac>',function(a){var pool=null;Object.keys(D.pools).forEach(function(n){if(D.pools[n].net&&!pool)pool=D.pools[n]});if(!pool)return print('% LAB: no complete DHCP pool configured.');var nn=i2n(pool.net),bc=nn+Math.pow(2,32-plen(pool.mask))-1,used=D.bind.map(function(b){return b.ip});Object.keys(D.ifs).forEach(function(n){if(D.ifs[n].ip)used.push(D.ifs[n].ip)});if(pool.gw)used.push(pool.gw);for(var x=nn+1;x<bc;x++){var ip=n2i(x);if(used.indexOf(ip)>-1)continue;if(D.excl.some(function(e){return x>=i2n(e[0])&&x<=i2n(e[1])}))continue;D.bind.push({ip:ip,mac:a[0]});return print('% LAB: DHCPDISCOVER/OFFER/REQUEST/ACK complete. Client '+a[0]+' leased '+ip+'\n  mask '+pool.mask+(pool.gw?', gateway '+pool.gw:'')+(pool.dns?', DNS '+pool.dns:''))}print('% LAB: pool exhausted.')});
function pad(s,n){s=String(s);while(s.length<n)s+=' ';return s}
function runcfg(){var o=['!','version 15.x (sim)','hostname '+D.host,'!'];if(D.secret)o.push('enable secret '+D.secret,'!');D.excl.forEach(function(e){o.push('ip dhcp excluded-address '+e[0]+(e[1]!=e[0]?' '+e[1]:''))});Object.keys(D.pools).forEach(function(n){var p=D.pools[n];o.push('ip dhcp pool '+n);if(p.net)o.push(' network '+p.net+' '+p.mask);if(p.gw)o.push(' default-router '+p.gw);if(p.dns)o.push(' dns-server '+p.dns);o.push('!')});D.dns.forEach(function(d){o.push('ip name-server '+d)});Object.keys(D.ifs).forEach(function(n){var i=D.ifs[n];o.push('interface '+n);if(i.desc)o.push(' description '+i.desc);o.push(i.ip?' ip address '+i.ip+' '+i.mask:' no ip address');if(!i.up)o.push(' shutdown');o.push('!')});if(D.ospf){o.push('router ospf '+D.ospf.id);if(D.ospf.rid)o.push(' router-id '+D.ospf.rid);D.ospf.nets.forEach(function(n){o.push(' network '+n)});o.push('!')}D.routes.forEach(function(r){o.push('ip route '+r.n+' '+r.m+' '+r.nh)});if(D.tel.src){o.push('!','telephony-service',' max-ephones '+D.tel.me,' max-dn '+D.tel.dn,' ip source-address '+D.tel.src+' port '+D.tel.port,'!')}Object.keys(D.dn).forEach(function(n){o.push('ephone-dn '+n);if(D.dn[n].num)o.push(' number '+D.dn[n].num);if(D.dn[n].name)o.push(' name '+D.dn[n].name);o.push('!')});Object.keys(D.eph).forEach(function(n){o.push('ephone '+n);if(D.eph[n].mac)o.push(' mac-address '+D.eph[n].mac);if(D.eph[n].btn)o.push(' button '+D.eph[n].btn);o.push('!')});o.push('end');return o.join('\n')}
/* mode navigation */
add('user','enable',function(){mode='priv'});
add('priv','disable',function(){mode='user'});
add('priv','configure terminal',function(){print('Enter configuration commands, one per line.  End with CNTL/Z.');mode='config'});
add('user','exit',function(){print('Session ends in this simulator; type enable to continue.')});
add('priv','exit',function(){mode='user'});
add('config,if,dhcp,ospf,tel,edn,eph','exit',function(){mode=(mode=='config')?'priv':'config'});
add('config,if,dhcp,ospf,tel,edn,eph','end',function(){mode='priv'});
add('config,if,dhcp,ospf,tel,edn,eph','do <cmd...>',function(a){run(a[0],'priv',true)});
/* global config */
add('config','hostname <name>',function(a){D.host=a[0]});
add('config','enable secret <pw...>',function(a){D.secret=a[0]});
add('config','ip name-server <ip>',function(a){if(!vip(a[0]))return bad();D.dns.push(a[0])});
add('config','interface <if...>',function(a){var n=nif(a[0]);if(!n||!D.ifs[n])return print('% Invalid interface type and number');ctx.ifn=n;mode='if'});
add('config','ip dhcp pool <name>',function(a){if(!D.pools[a[0]])D.pools[a[0]]={};ctx.pool=a[0];mode='dhcp'});
add('config','ip dhcp excluded-address <low> <high>',function(a){if(!vip(a[0])||(a[1]&&!vip(a[1])))return bad();D.excl.push([a[0],a[1]||a[0]])},1);
add('config','ip route <net> <mask> <nexthop>',function(a){if(!vip(a[0])||!vmask(a[1])||!vip(a[2]))return bad();D.routes.push({n:a[0],m:a[1],nh:a[2]})});
add('config','no ip route <net> <mask> <nexthop>',function(a){var b=D.routes.length;D.routes=D.routes.filter(function(r){return !(r.n==a[0]&&r.m==a[1]&&r.nh==a[2])});if(b==D.routes.length)print('%No matching route to delete')});
add('config','router ospf <id>',function(a){if(!/^\d+$/.test(a[0]))return bad();if(!D.ospf)D.ospf={id:a[0],nets:[],rid:''};mode='ospf'});
add('config','telephony-service',function(){mode='tel'});
add('config','ephone-dn <n>',function(a){if(!D.dn[a[0]])D.dn[a[0]]={num:'',name:''};ctx.k=a[0];mode='edn'});
add('config','ephone <n>',function(a){if(!D.eph[a[0]])D.eph[a[0]]={mac:'',btn:''};ctx.k=a[0];mode='eph'});
/* interface */
add('if','ip address <ip> <mask>',function(a){if(!vip(a[0])||!vmask(a[1]))return bad();var i=D.ifs[ctx.ifn];i.ip=a[0];i.mask=a[1]});
add('if','no ip address',function(){var i=D.ifs[ctx.ifn];i.ip='';i.mask=''});
add('if','no shutdown',function(){D.ifs[ctx.ifn].up=true;print('%LINK-5-CHANGED: Interface '+ctx.ifn+', changed state to up')});
add('if','shutdown',function(){D.ifs[ctx.ifn].up=false;print('%LINK-5-CHANGED: Interface '+ctx.ifn+', changed state to administratively down')});
add('if','description <text...>',function(a){D.ifs[ctx.ifn].desc=a[0]});
/* dhcp */
add('dhcp','network <net> <mask>',function(a){if(!vip(a[0])||!vmask(a[1]))return bad();D.pools[ctx.pool].net=net(a[0],a[1]);D.pools[ctx.pool].mask=a[1]});
add('dhcp','default-router <ip>',function(a){if(!vip(a[0]))return bad();D.pools[ctx.pool].gw=a[0]});
add('dhcp','dns-server <ip>',function(a){if(!vip(a[0]))return bad();D.pools[ctx.pool].dns=a[0]});
/* ospf */
add('ospf','router-id <ip>',function(a){if(!vip(a[0]))return bad();D.ospf.rid=a[0]});
add('ospf','network <net> <wildcard> area <n>',function(a){if(!vip(a[0])||!vip(a[1]))return bad();D.ospf.nets.push(a[0]+' '+a[1]+' area '+a[2])});
/* telephony */
add('tel','max-ephones <n>',function(a){D.tel.me=+a[0]||0});
add('tel','max-dn <n>',function(a){D.tel.dn=+a[0]||0});
add('tel','ip source-address <ip> port <p>',function(a){if(!vip(a[0]))return bad();D.tel.src=a[0];D.tel.port=+a[1]||2000},2);
add('edn','number <x>',function(a){D.dn[ctx.k].num=a[0]});
add('edn','name <t...>',function(a){D.dn[ctx.k].name=a[0]});
add('eph','mac-address <mac>',function(a){D.eph[ctx.k].mac=a[0]});
add('eph','button <b>',function(a){D.eph[ctx.k].btn=a[0]});
function bad(){print('% Invalid input detected.')}
/* parser */
function wordAt(d,i){if(i<d.p.length)return d.p[i];return d.v?d.p[d.p.length-1]:undefined}
function filt(list,i,tok){var t=tok.toLowerCase();var lit=list.filter(function(d){var w=wordAt(d,i);return w&&!ISPH(w)&&w.indexOf(t)==0});if(lit.length){var ex=lit.filter(function(d){return wordAt(d,i)==t});if(ex.length)return ex;var ws={};lit.forEach(function(d){ws[wordAt(d,i)]=1});if(Object.keys(ws).length>1)return 'amb';return lit}return list.filter(function(d){var w=wordAt(d,i);return w&&ISPH(w)})}
function run(line,forceMode,quiet){var m=forceMode||mode,toks=line.trim().split(/\s+/).filter(Boolean);if(!toks.length)return;var c=C[m],saved=mode;for(var i=0;i<toks.length;i++){var r=filt(c,i,toks[i]);if(r=='amb')return print('% Ambiguous command:  "'+toks.slice(0,i+1).join(' ')+'"');if(!r.length){return print('% Invalid input detected at the \'^\' marker.')}c=r;}
var d=c.filter(function(x){return toks.length>=x.p.length-x.o&&(toks.length<=x.p.length||x.v)})[0];if(!d)return print('% Incomplete command.');var args=[];d.p.forEach(function(w,i){if(ISPH(w)){if(w.indexOf('...>')>-1)args.push(toks.slice(i).join(' '));else args.push(toks[i])}});if(forceMode){mode=forceMode}d.f(args);if(forceMode&&!(d.p[0]=='enable'||d.p[0]=='disable'))mode=saved}
function nextWords(toks,partial){var c=C[mode];for(var i=0;i<toks.length;i++){var r=filt(c,i,toks[i]);if(r=='amb'||!r.length)return[];c=r}var set={};c.forEach(function(d){var w=wordAt(d,toks.length);if(w&&(!partial||ISPH(w)||w.indexOf(partial.toLowerCase())==0))set[w]=1});return Object.keys(set)}
var api={D:D,run:run,prompt:promptText,next:nextWords,isPh:ISPH,end:function(){if(mode!='user'&&mode!='priv')mode='priv'}};
return api;
}
g.KIOS=KIOS;
})(window);
