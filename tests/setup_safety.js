(()=>{const s=newStudent(6,5,'5번');Object.assign(s.l1,{introSeen:true,done:true,found:['crane','goral','otter','cat','route','msg'],pieces:[0,1,2,3,4,5],acts:{wetland:true,forest:true,habitat:true,fence:true,tower:true}});
 s.role='safety';s.robot={name:'로봇5',color:'#9bc53d',body:1,move:'track',sensors:['heat','camera'],funcs:['fire','record']};
 s.rules=[{cond:'injured',acts:['distance','observe','expert']},{cond:'unsure',acts:['stop','ask']},{cond:'person',acts:['guide']},{cond:'fire',acts:['record','human']}];
 ['rule','sensor','rock','course'].forEach(id=>s.tests[id]=Object.assign({star:3,ok:true,notes:[],sig:V.testSig(s,id)},id==='course'?{found:2,can:3,total:5,rec:true,helped:true,hits:0,zones:true}:{}));s.l2={reg:true,step:6};Store.use(s);return V.l2(s,Klass.level(6));})()
