// Complete phrases let each language put numbers and labels in their natural order.
const storyCopy = document.documentElement.lang === 'zh-CN' ? {
  present:'全屏演示', exit:'退出全屏', noFullscreen:'当前窗口无法全屏演示',
  pause:'暂停波形动画', play:'播放波形动画',
  wave:{solo:'只剩 A 波', aligned:'同相叠加', cancelled:'完全抵消', quarter:'相差四分之一个周期', stronger:'相互增强', weaker:'部分抵消'},
  peak:(state,n)=>`${state}，合成振幅为 A 波的 ${n} 倍`,
  amplitude:n=>`A 波的 ${n}%`, phase:(n,state)=>`相位差 ${n} 度，${state}`,
  group:letter=>letter+' 组',
  above:(limit,a,b)=>`超过 ${limit} 的观测值：A 组 ${a}/11，B 组 ${b}/11`,
  showDots:'展开数据点', hideDots:'收起数据点', means:'仅显示平均数', ranges:'A 组 45–55，B 组 17–83',
  plot:(summary,open)=>`两组平均数都是 50。${summary}。${open?'A 组落在 45 到 55 之间，B 组从 17 到 83 跨度很大。':'数据点已收起。'}`,
  optics:{spot:'聚光',standard:'标准',flood:'泛光'},
  tasks:['原型','测试','文档','推广','上线'], day:n=>`第 ${n} 天`, days:n=>`${n} 天`,
  release:(n,delta)=>`第 ${n} 天上线，${delta===0?'正好赶上原计划':(delta>0?'比原计划晚 ':'比原计划早 ')+Math.abs(delta)+' 天'}`,
  tied:'测试和文档同一天收尾，两头都不能耽误。', testing:'文档先完成，上线还要等测试跑完。', docs:'测试先结束，上线还得等文档齐备。',
  schedule:(d,t,r,gate)=>`原型第 ${d} 天收尾，测试算 ${t} 天，预计第 ${r} 天上线。${gate}`,
  stops:[
    ['码头','渔船系在木栈桥边，水波晃着船影。从这里出发，顺着岸边往集市走。'],
    ['集市','几条海边小巷在广场碰头。远远看见条纹遮阳棚，就是集市到了。'],
    ['灯塔','灯塔立在岬角高处。站在这里回头看，刚才走过的海湾全在眼底。']
  ],
  view:name=>name+'风景', distance:(total,left)=>`全程 ${total} 公里，还剩 ${left} 公里`,
  walk:(n,name)=>`走到全程的 ${n}% 左右，靠近${name}`,
  teams:[
    ['用户研究','咖啡馆店员每天都要搬动椅子。听完他们的习惯，团队定下第一条标准：轻巧、好拿取。'],
    ['造型设计','设计师按实物比例画座面和靠背的弧线，让人坐下来时后背能自然靠稳。'],
    ['结构设计','弯曲的钢管架托住胶合板椅面。弯角多大、椅腿怎么撑开，都要靠样椅反复试出来。'],
    ['制作工艺','车间先把胶合板压出弧度，再把边角磨圆、做好表面处理，最后才装上椅架。']
  ],
  joints:[
    '店员顺手抓着椅面就能把椅子提起来，连接处得扛住整把椅子的分量。',
    '椅面边缘往下包了一点，合上之后刚好把两侧的钢管藏住。',
    '两侧钢管托着椅面，中间的横撑稳住间距，坐上去才不会晃。',
    '趁还没装上椅架，先把胶合板边缘打磨顺手；装好后再想仔细修边就难了。'
  ],
  chair:open=>open?'拆开的椅子，木质椅面与钢管架分离。':'装配好的椅子，木质椅面固定在钢管架上。',
  contribution:name=>'了解'+name+'组的工作'
} : {
  present:'Present', exit:'Exit presentation', noFullscreen:'Fullscreen is unavailable in this browser window',
  pause:'Pause wave animation', play:'Play wave animation',
  wave:{solo:'Wave A alone',aligned:'Full reinforcement',cancelled:'Complete cancellation',quarter:'Quarter-cycle offset',stronger:'Partial reinforcement',weaker:'Partial cancellation'},
  peak:(state,n)=>`${state} · peak ${n} × A`, amplitude:n=>n+'% of A', phase:(n,state)=>n+' degrees, '+state,
  group:letter=>'Group '+letter,
  above:(limit,a,b)=>`Above ${limit} · A: ${a}/11 · B: ${b}/11`,
  showDots:'Reveal observations', hideDots:'Collapse observations', means:'Means only', ranges:'A: 45–55 · B: 17–83',
  plot:(summary,open)=>'Both means are 50. '+summary+'. '+(open?'Group A stays tight between 45 and 55, while Group B stretches from 17 to 83.':'Observations collapsed.'),
  optics:{spot:'spot',standard:'standard',flood:'flood'},
  tasks:['Prototype','Testing','Documentation','Outreach','Release'], day:n=>'Day '+n, days:n=>n+' days',
  release:(n,delta)=>'Release · day '+n+' · '+(delta===0?'on schedule':Math.abs(delta)+(Math.abs(delta)===1?' day ':' days ')+(delta>0?'later':'earlier')),
  tied:'Testing and documentation wrap up on the same day.', testing:'Documentation finishes first; the release waits on testing.', docs:'Testing finishes first; the release waits on documentation.',
  schedule:(d,t,r,gate)=>`Prototype wraps on day ${d}, testing runs ${t} days, and release lands on day ${r}. ${gate}`,
  stops:[
    ['Harbor','Fishing boats tie up along the timber piers as the water laps the pilings. The walk starts right by the quay.'],
    ['Market','Narrow lanes meet around an open square, where striped awnings mark the market stalls.'],
    ['Lighthouse','Up on the headland, the tower looks back over the whole bay you just walked around.']
  ],
  view:name=>name+' view', distance:(total,left)=>total+' km total · '+left+' km remaining',
  walk:(n,name)=>n+' percent along the route, near the '+name,
  teams:[
    ['Research','Café staff move chairs all morning. Talking with them set the first rule: light enough to lift easily.'],
    ['Design','Full-scale drawings shape the seat and back so someone sitting down can lean back naturally.'],
    ['Engineering','A bent steel tube frame carries the plywood shell; prototypes test the bend radius and leg stance.'],
    ['Craft','The shop presses the shell, eases the edges, and finishes the timber before putting it on the frame.']
  ],
  joints:[
    'Staff often pick a chair up by the shell, so the joint underneath has to take the full weight.',
    'The shell lip drops over the side rails, tucking the hardware out of sight once assembled.',
    'Side rails support the seat while crossbars keep the frame from spreading under load.',
    'Easing the plywood edges happens before assembly—once the frame is on, tight corners get awkward.'
  ],
  chair:open=>open?'Plywood shell separated from the tubular steel frame':'Assembled plywood chair on a tubular frame',
  contribution:name=>name+' contribution'
};