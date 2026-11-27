function illustrated(visual, step) {
  return { ...step, visual };
}

// Both the coach and printable guide use these instructions and completion conditions.
export function lessonBook(lang) {
  const t = (en, zh) => (lang === 'zh-CN' ? zh : en);
  // Describe the current screen or goal here. Report an action’s result in the following step.
  const step = (event, match, focus, text, action) => ({ event, match, focus, text, action });
  const read = (...copy) => step('check', {}, '', ...copy);
  const open = (n, ...copy) => step('select', { n }, 'row' + n, ...copy);
  const openPin = (n, ...copy) => step('select', { n }, 'pin' + n, ...copy);
  const save = (n, match, ...copy) =>
    step('save', { n, ...match }, '.form-actions .primary', ...copy);
  const backInEditor = t('The audience window has closed. Add note is back at the top of your presenter window, where you can edit your notes again.', '观众窗口已经关闭，演讲者窗口顶部又出现了“添加批注”，你可以继续编辑批注了。');
  const start = step(
    'present',
    {},
    '#session',
    t('Your notes are ready. How would you use them during a talk? This is a good time for a practice run.', '批注准备好了，真正讲的时候该怎么用呢？现在可以试讲一次。'),
    t('Click <b>Present</b> at the top.', '点击顶部的<b>开始演示</b>。')
  );
  const returnToPresenter = read(
    t('You now have two windows. <b>PresenTwin · Audience</b> shows the page your audience sees. The original window is your <b>presenter view</b>. Its numbered pins guide your talk.', '现在有两个窗口。<b>PresenTwin · 观众窗口</b>里是观众看到的页面。原来的窗口是你的<b>演讲者视图</b>，里面的编号标记可以提醒你接下来要讲什么。'),
    t('Return to your <b>presenter view</b>.', '回到你的<b>演讲者视图</b>。')
  );
  const end = (observation) => step(
    'end',
    {},
    '#session',
    observation,
    t('In the presenter view, click <b>End session</b>.', '在演讲者视图中点击<b>结束演示</b>。')
  );
  const place = (n, anchor, kind, ...copy) =>
    step('place', { n, anchor, kind }, kind === 'move' ? 'pin' + n : '', ...copy);
  const addOp = (i, ...copy) => step('add-op', { n: 1, i }, '#add-operation', ...copy);
  const capture = (i, trigger, match, ...copy) =>
    step('capture', { n: 1, i, trigger, ...match }, '.operation:last-child .pick-target', ...copy);
  const pick = (i, trigger, ...copy) =>
    step('pick', { n: 1, i, trigger }, '.operation:last-child .pick-target', ...copy);
  const sample = (i, trigger, match, ...copy) =>
    step('sample', { n: 1, i, trigger, ...match }, '', ...copy);
  const fire = (n, trigger, action, ...copy) => step('fire', { n, trigger, action }, '', ...copy);
  const picker = (value, ...copy) => step('pick-share', { value }, '', ...copy);
  return [
    {
      title: t('Write your first note', '写下第一条批注'),
      finished: t('Pin 1 has opened your saved sentence again. That same pin is your reminder when you give the talk.', '标记 1 又打开了刚保存的那句话。演讲时，这个标记就是你的提示。'),
      steps: [
        step(
          'begin-place',
          { kind: 'new' },
          '#add',
          t('What would you like to say when you show the weather page? You can put those words beside the forecast so only you can read them during your talk.', '展示天气页面时，你想说些什么？你可以把这段话放在预报旁边，演讲时只有你能读到。'),
          t('Near the top right, click <b>Add note</b>.', '点击右上方的<b>添加批注</b>。')
        ),
        place(
          1,
          '#target-a',
          'new',
          t('The page is ready for you to choose a spot for your first note. The circle labeled <b>Target A</b> is your practice spot.', '现在可以为第一条批注选位置了。页面上标着<b>靶心 A</b>的圆圈就是这次练习的位置。'),
          t('Click the middle of <b>Target A</b>.', '点击<b>靶心 A</b>的中心。')
        ),
        illustrated('editor', save(
          1,
          { anchor: '#target-a' },
          t('There’s now a numbered pin at Target A. Its <b>Private note</b> box is open on the right. What would you like to say here? One opening line is “Today I’ll show you the forecast.”', '靶心 A 上现在有了一个编号标记。右边打开了它的<b>私有批注</b>框。讲到这里时，你想说什么？开场白可以是“今天我来介绍天气预报”。'),
          t('Type your opening line in the box, then click <b>Save note</b>.', '在框里输入你的开场白，然后点击<b>保存批注</b>。')
        )),
        step(
          'cancel',
          { n: 1 },
          'row1',
          t('Your sentence is saved. The writing box is still open and takes up part of the sidebar. For now, you only need its heading.', '句子已经保存了。输入框还开着，占了一部分侧栏。现在只需要留着批注标题。'),
          t('In the sidebar, click the open <b>Note 1</b> heading.', '点击侧栏中已展开的<b>批注 1</b>标题。')
        ),
        openPin(
          1,
          t('The writing box is folded away. Pin 1 is still on the page. It’s another way to get back to your sentence.', '输入框已经收起，标记 1 还在页面上。通过这个标记，也可以找到刚才写的那句话。'),
          t('If the sidebar covers the pin, close it with the × beside <b>Presenter notes</b>. Then click pin <b>1</b> on the page.', '如果侧栏挡住标记，先点击<b>演讲者批注</b>旁边的 × 收起侧栏。然后点击页面上的标记 <b>1</b>。')
        )
      ]
    },
    {
      title: t('Move, edit, and delete a note', '移动、修改和删除批注'),
      finished: t('The spare note and its pin are gone. Note 1 and its words are still there.', '备用批注和它的标记已经删除，批注 1 和里面的文字都还在。'),
      steps: [
        place(
          1,
          '#target-b',
          'move',
          t('Pin 1 is at Target A. Suppose the words belong beside Target B instead. Moving something with the mouse button held down is called dragging.', '标记 1 在靶心 A 上。假设这段话放在靶心 B 旁边更合适。按住鼠标键移动东西，就叫作拖动。'),
          t('Hold down the mouse button on pin <b>1</b>, drag it to <b>Target B</b>, then let go.', '在标记 <b>1</b> 上按住鼠标键，拖到<b>靶心 B</b>，然后松开。')
        ),
        place(
          1,
          '#target-a',
          'edit-position',
          t('Pin 1 is now at Target B, with the same words. Suppose you want it back at A. This time you can choose its spot with two clicks.', '标记 1 现在到了靶心 B，里面的文字还是原来的。假设你想把它放回 A。这次可以用两次点击来选位置。'),
          t('In Note 1, click <b>Place again</b>, then click <b>Target A</b>.', '在批注 1 中点击<b>重新放置</b>，再点击<b>靶心 A</b>。')
        ),
        save(
          1,
          { anchor: '#target-a' },
          t('Pin 1 is back at Target A. This is the spot you want to keep.', '标记 1 回到了靶心 A。这就是你想保留的位置。'),
          t('Click <b>Save note</b>.', '点击<b>保存批注</b>。')
        ),
        step(
          'cancel',
          { n: 1, dirty: true },
          '#cancel-note',
          t('Suppose you try a new word and then decide you liked your saved sentence better. You can practice that with a small edit.', '假设你换了个词，又觉得刚才保存的说法更好。可以改一个字来试试。'),
          t('Add a word to <b>Private note</b>, then click <b>Cancel</b> below it.', '在<b>私有批注</b>里加一个字，然后点击下方的<b>取消</b>。')
        ),
        open(
          1,
          t('The writing box is closed. Did the extra word become part of your saved sentence? You can check in Note 1.', '输入框已经关闭。刚加的字有没有保留下来？批注 1 里可以看到答案。'),
          t('Click the <b>Note 1</b> heading.', '点击<b>批注 1</b>的标题。')
        ),
        step(
          'cancel',
          { n: 1, dirty: true },
          'row1',
          t('The saved sentence is back without the extra word. There’s another way to cancel an edit using the open note heading or its pin. This time you’ll use the heading.', '保存的原句又出现了，刚加的字不在里面。通过已展开的批注标题或页面上的标记，也可以取消修改。这次试试用标题。'),
          t('Type another word, then click the open <b>Note 1</b> heading again.', '再输入一个字，然后再次点击已展开的<b>批注 1</b>标题。')
        ),
        step(
          'sidebar',
          { open: false },
          '#close-sidebar',
          t('The writing box is folded away again. The list of notes still takes up space beside the page. Suppose you want more room for the forecast.', '输入框又收起来了。批注列表还占着页面旁边的一块地方。假设你想给预报留出更多空间。'),
          t('Click the × beside <b>Presenter notes</b>.', '点击<b>演讲者批注</b>旁的 ×。')
        ),
        step(
          'sidebar',
          { open: true },
          '#manage',
          t('The page has more room now, and your pins are still there. When a pin is hard to find, the notes list is a handy way to find it by number.', '页面现在宽敞了，标记也都还在。页面上的标记不好找时，可以在批注列表里按编号找到它。'),
          t('Near the top, click <b>Notes</b>.', '点击顶部的<b>批注</b>。')
        ),
        open(
          2,
          t('Note 2 is a spare note for deletion practice. Note 1 holds the sentence you want to keep.', '批注 2 是专门用来练习删除的备用批注。要保留的那句话在批注 1 里。'),
          t('Click the <b>Note 2</b> heading.', '点击<b>批注 2</b>的标题。')
        ),
        step(
          'delete',
          { n: 2 },
          '#delete-note',
          t('Note 2 is open. This is the spare note you no longer need. Its Delete button is below the writing box.', '批注 2 已经打开了。这条备用批注用不到了，它的删除按钮就在输入框下方。'),
          t('Below Note 2, click <b>Delete</b>, then confirm with <b>Delete note</b>.', '在批注 2 下方点击<b>删除</b>，再点击<b>删除批注</b>确认。')
        )
      ]
    },
    {
      title: t('Open and close a note with buttons', '用按钮展开和收起批注'),
      finished: backInEditor,
      steps: [
        openPin(
          1,
          t('Suppose you want a reminder as you show the forecast. Pin 1 marks the note for that part of your talk.', '假设你想在展示预报时看到一句提示。标记 1 对应的就是讲这部分时要用的批注。'),
          t('To set up that note, click pin <b>1</b>.', '要设置这条批注，点击标记 <b>1</b>。')
        ),
        addOp(
          0,
          t('Note 1 starts <b>Collapsed</b>, which means its words are folded away during a talk until you open it. An operation pairs a <b>Trigger</b> (such as a button click) with an <b>Action</b> (such as opening the note).', '批注 1 的初始状态是<b>收起</b>，演示中要展开才能读到文字。一项操作包括<b>触发条件</b>（比如点击按钮）和<b>动作</b>（比如展开批注）。'),
          t('Below the note, click <b>Add operation</b>.', '点击批注下方的<b>添加操作</b>。')
        ),
        pick(
          0,
          'click',
          t('The trigger for this rule is a click. <b>Click a page item</b> is already selected in a new operation. <b>Pick on page</b> lets you point out which item you mean.', '这条规则由点击触发。新操作的触发条件默认是<b>点击页面项目</b>。接下来要在页面上指出具体是哪个项目。'),
          t('With <b>Click a page item</b> selected, click <b>Pick on page</b>.', '确认当前选中的是<b>点击页面项目</b>后，点击<b>在页面上选择</b>。')
        ),
        capture(
          0,
          'click',
          { selector: '#show' },
          t('The weather page is ready for you to pick a button. For your first rule, you need the button you use to show today’s forecast.', '现在可以在天气页面上选按钮了。第一条规则要用的是显示今日预报的那个按钮。'),
          t('On the weather page, click <b>Show forecast</b>.', '点击天气页面上的<b>显示预报</b>。')
        ),
        illustrated('operation', addOp(
          1,
          t('Operation 1 now names <b>Show forecast</b>. Its action is already <b>Expand note</b>. You also need a rule for when you finish talking about the forecast.', '操作 1 里已经有了<b>显示预报</b>，动作是<b>展开批注</b>。讲完预报时，还需要一条收起批注的规则。'),
          t('Click <b>Add operation</b> again.', '再次点击<b>添加操作</b>。')
        )),
        capture(
          1,
          'click',
          { selector: '#hide' },
          t('Operation 2 is ready for its own button. For the end of this part of your talk, you need <b>Hide forecast</b>.', '现在可以给操作 2 选按钮了。讲完这一部分时，你要用的是<b>隐藏预报</b>。'),
          t('In <b>Operation 2</b>, click <b>Pick on page</b>, then click <b>Hide forecast</b>.', '在<b>操作 2</b>中点击<b>在页面上选择</b>，再点击<b>隐藏预报</b>。')
        ),
        save(
          1,
          { recipe: 'buttons' },
          t('Operation 2 now names <b>Hide forecast</b>. Its action still says <b>Expand note</b>. For this button, you want to fold your words away.', '操作 2 已经选好了<b>隐藏预报</b>，动作还是<b>展开批注</b>。这次你想把文字收起来。'),
          t('In Operation 2, set <b>Action</b> to <b>Collapse note</b>, then click <b>Save note</b>.', '在操作 2 中把<b>动作</b>设为<b>收起批注</b>，然后点击<b>保存批注</b>。')
        ),
        start,
        returnToPresenter,
        fire(
          1,
          'click',
          'expand',
          t('You’re ready to give today’s forecast. Does the first button bring up the words you prepared?', '现在轮到你播报今天的天气了。第一个按钮能调出你准备好的演讲词吗？'),
          t('In your presenter view, click <b>Show forecast</b>.', '在演讲者视图中点击<b>显示预报</b>。')
        ),
        fire(
          1,
          'click',
          'collapse',
          t('Both windows show the forecast now. Your words are open beside pin 1 in the presenter view. Suppose you’ve just finished reading them.', '现在两个窗口都显示了预报。标记 1 旁边的演讲词只有在演讲者视图里能看到。假设你刚读完这段话。'),
          t('Click <b>Hide forecast</b>.', '点击<b>隐藏预报</b>。')
        ),
        end(t('The forecast is hidden again, and the words beside pin 1 have folded away. That was the last part of your talk.', '预报已经隐藏，标记 1 旁的文字也收起来了。这一段试讲到这里就结束了。'))
      ]
    },
    {
      title: t('Try a setting, a key, and a scroll', '试用设置、按键和滚动'),
      finished: backInEditor,
      steps: [
        openPin(
          1,
          t('Suppose you want a reminder at the warmest temperature, a key for when you finish speaking, and another reminder at Friday’s forecast. All three belong to Note 1.', '假设你想在气温最高时看到提示，讲完后用一个键把提示收起，讲到星期五时再看到提示。这三条规则都属于批注 1。'),
          t('Click pin <b>1</b>.', '点击标记 <b>1</b>。')
        ),
        addOp(
          0,
          t('Note 1 is open. The first part of your talk is about temperature, so your first rule needs the slider on the weather page.', '批注 1 已经打开了。你先讲气温，所以第一条规则要用到天气页面上的温度滑块。'),
          t('Click <b>Add operation</b>.', '点击<b>添加操作</b>。')
        ),
        pick(
          0,
          'input',
          t('The slider changes a setting on the page. You can show PresenTwin exactly which value should open your note.', '滑块控制的是页面上的一项设置。你可以指出要在哪个数值展开批注。'),
          t('Under <b>Trigger</b>, choose <b>Change a setting</b>, then click <b>Set on page</b>.', '在<b>触发条件</b>中选择<b>调整页面设置</b>，然后点击<b>在页面上设置</b>。')
        ),
        sample(
          0,
          'input',
          { selector: '#temp', value: '24' },
          t('You want the reminder at the warmest setting. On this slider that’s 24 °C, at the far right.', '你要在最热时看到提示。这个滑块最右端就是最高温度 24 °C。'),
          t('Move the temperature slider to <b>24 °C</b>.', '将温度滑块拖到 <b>24 °C</b>。')
        ),
        capture(
          0,
          'input',
          { selector: '#temp', value: '24' },
          t('The temperature now reads 24 °C. This is the value you want to keep for the first rule. Its note action is already <b>Expand note</b>.', '温度现在是 24 °C。这是第一条规则要记住的数值，批注动作已经是<b>展开批注</b>。'),
          t('Click <b>Use this setting</b>.', '点击<b>使用此设置</b>。')
        ),
        step(
          'cancel-capture',
          { n: 1, trigger: 'input' },
          '.pick-target',
          t('Operation 1 now has your 24 °C setting. Suppose you try a cooler temperature and change your mind. For this practice, you want to keep the original 24 °C.', '操作 1 里现在记录了 24 °C。假设你试了一个较低的温度，又改了主意。这次练习要保留原来的 24 °C。'),
          t('Click <b>Set on page</b>, move the slider left, then click that <b>Cancel</b> button.', '点击<b>在页面上设置</b>，将滑块向左拖，再点击那个<b>取消</b>按钮。')
        ),
        addOp(
          1,
          t('Operation 1 still has 24 °C because you canceled the new choice. Next, you want a quick way to close the note when you finish speaking.', '刚才取消了新选择，所以操作 1 里仍然是 24 °C。接下来，你需要一种讲完后快速收起批注的方法。'),
          t('Click <b>Add operation</b>.', '点击<b>添加操作</b>。')
        ),
        capture(
          1,
          'key',
          { value: 'k' },
          t('PresenTwin can remember the key you press. For this talk, your key will be the lowercase letter k, without Shift.', 'PresenTwin 可以记住你实际按下的键。这次用的是小写 k，不用按 Shift。'),
          t('Choose the <b>Press a key</b> trigger, click the <b>Press a key</b> button, then press <b>k</b>.', '选择<b>按下一个键</b>作为触发条件，点击<b>按下一个键</b>按钮，然后按 <b>k</b>。')
        ),
        addOp(
          2,
          t('Operation 2 now has the letter k. You want that key for closing the note. You also need a third rule for the Friday forecast.', '操作 2 已经记下了字母 k。你想用这个键收起批注，还需要第三条规则来讲星期五的预报。'),
          t('Set the key’s <b>Action</b> to <b>Collapse note</b>, then click <b>Add operation</b>.', '把按键的<b>动作</b>设为<b>收起批注</b>，然后点击<b>添加操作</b>。')
        ),
        pick(
          2,
          'scroll',
          t('Friday is at the bottom of the forecast. You can teach PresenTwin to open your note when you scroll there.', '星期五在预报的最下面。你可以让 PresenTwin 在滚动到那里时展开批注。'),
          t('Choose <b>Scroll to a position</b>, then click <b>Choose position</b>.', '选择<b>滚动到指定位置</b>，再点击<b>选择滚动位置</b>。')
        ),
        sample(
          2,
          'scroll',
          { selector: '#week', bottom: true },
          t('The <b>Five-day forecast</b> box has its own scroll area. A mouse wheel or two fingers on a touchpad will move the days inside it.', '<b>五日预报</b>这个框可以单独滚动。鼠标滚轮或触控板上的双指滑动都能让框里的日期移动。'),
          t('With the pointer inside that box, scroll down to Friday at the very bottom.', '把指针放在框内，一直向下滚动到最底部的星期五。')
        ),
        capture(
          2,
          'scroll',
          { selector: '#week', bottom: true },
          t('Friday is now visible at the bottom of the box. This is the place you want to keep for Operation 3.', '现在滚动框底部已经能看到星期五了。这就是操作 3 要记住的位置。'),
          t('Above the weather page, click <b>Use this position</b>.', '点击天气页面上方的<b>使用这个位置</b>。')
        ),
        addOp(
          3,
          t('Operation 3 now has a scroll position. You have three rules to keep. A spare fourth rule is a safe way to practice removing one.', '操作 3 已经记下了滚动位置。前三条规则都要保留。可以用多出来的第四条来练习删除。'),
          t('Click <b>Add operation</b> once more.', '再点击一次<b>添加操作</b>。')
        ),
        step(
          'key-choice',
          { n: 1, i: 3, value: 'Enter' },
          '.operation:last-child [name=trigger]',
          t('You can also choose a key from a list. This spare rule will use Enter.', '按键也可以从列表中选择。这条备用规则用的是回车键。'),
          t('Choose the <b>Press a key</b> trigger, then select <b>Enter</b> under <b>Or choose a key</b>.', '选择<b>按下一个键</b>作为触发条件，然后在<b>或选择按键</b>中选择<b>回车</b>。')
        ),
        step(
          'remove-op',
          { n: 1, i: 3 },
          '.operation:last-child .remove-op',
          t('Operation 4 now has the Enter key. It was just for practice. Each operation has its own ×, so the number beside it matters.', '操作 4 已经选了回车键。它只是用来练习的。每项操作都有自己的 ×，所以要分清旁边的编号。'),
          t('Click the × in <b>Operation 4</b>.', '点击<b>操作 4</b>里的 ×。')
        ),
        save(
          1,
          { recipe: 'controls' },
          t('The spare rule is gone. Three remain: 24 °C and the Friday scroll are set to expand the note, and k is set to collapse it.', '备用规则已经删除，还剩三条：24 °C 和滚动到星期五的动作都是展开批注，k 对应的是收起批注。'),
          t('Click <b>Save note</b>.', '点击<b>保存批注</b>。')
        ),
        start,
        returnToPresenter,
        fire(
          1,
          'input',
          'expand',
          t('Your first test is the temperature rule. The value you saved was 24 °C.', '先试温度规则。你刚才保存的数值是 24 °C。'),
          t('In the presenter view, move the slider left, then right to <b>24 °C</b>.', '在演讲者视图中把滑块先向左拖，再向右拖到 <b>24 °C</b>。')
        ),
        fire(
          1,
          'key',
          'collapse',
          t('Your note opened at 24 °C. Now it’s time to try the key you chose for closing it. The weather page needs to receive that key press.', '温度达到 24 °C 时，批注展开了。现在试试为收起批注选的那个键。这次按键要让天气页面接收到。'),
          t('Click the weather page heading, then press lowercase <b>k</b>.', '点击天气页面标题，然后按小写 <b>k</b>。')
        ),
        fire(
          1,
          'scroll',
          'expand',
          t('The words folded away when you pressed k. The last rule uses a position inside the five-day forecast. Monday is a good place to start that test.', '刚才按下 k，文字就收起来了。最后一条规则用的是五日预报框里的滚动位置。可以从星期一开始试。'),
          t('Inside <b>Five-day forecast</b>, scroll up to Monday, then down to the very bottom.', '在<b>五日预报</b>框中先向上滚动到星期一，再向下滚动到最底部。')
        ),
        end(t('Your words opened again when you reached Friday. You’ve now tried the slider, the key, and the scroll rule.', '刚才滚动到星期五时，批注又展开了。现在滑块、按键和滚动这三条规则都试过了。'))
      ]
    },
    {
      title: t('Repair three red warnings', '修复三个红色警告'),
      finished: backInEditor,
      steps: [
        open(
          1,
          t('These three notes worked on an older weather page. The page changed, but your words are still there. The first warning explains why pin 1 is missing.', '天气页面改了，原来能用的三条批注现在有了警告，但你写的话还在。第一条警告会告诉你为什么标记 1 不见了。'),
          t('If the sidebar is closed, click <b>Notes</b>. Open the red <b>Note 1</b> heading.', '如果侧栏已关闭，点击<b>批注</b>，再打开红色的<b>批注 1</b>标题。')
        ),
        illustrated('repair', place(
          1,
          '#target-a',
          'edit-position',
          t('The old spot is gone. Giving the same note a new spot lets you keep the words you wrote.', '原来的位置已经没有了。给批注换个位置，写好的话就能继续用。'),
          t('Click <b>Place again</b>, then click <b>Target A</b>.', '点击<b>重新放置</b>，再点击<b>靶心 A</b>。')
        )),
        save(
          1,
          { anchor: '#target-a' },
          t('Pin 1 is visible again at Target A, and your words are still in its box. This is the spot you want to keep.', '靶心 A 上又能看到标记 1 了，框里的文字也还在。这就是你要保留的位置。'),
          t('Click <b>Save note</b>.', '点击<b>保存批注</b>。')
        ),
        open(
          2,
          t('Note 1 has its new spot. Note 2 still has a red warning, even though its pin is on the page. What does its warning say?', '批注 1 的新位置已经保存了。批注 2 的标记明明在页面上，却还有红色警告。警告里写了什么？'),
          t('Open the red <b>Note 2</b> heading.', '打开红色的<b>批注 2</b>标题。')
        ),
        step('pick', { n: 2, i: 0, trigger: 'click' }, '.pick-target',
          t('The warning is inside Note 2’s operation. The old button is missing. The pin itself is in the right place.', '警告出现在批注 2 的操作里。原先的按钮找不到了，标记本身的位置没有问题。'),
          t('Inside the red operation, click <b>Pick on page</b>.', '在标红的操作中点击<b>在页面上选择</b>。')
        ),
        step('capture', { n: 2, i: 0, selector: '#show' }, '',
          t('The replacement button on this page is called Show forecast.', '这个页面上的新按钮叫作“显示预报”。'),
          t('Click <b>Show forecast</b>.', '点击<b>显示预报</b>。')
        ),
        save(2, { recipe: 'repair-button' },
          t('The operation now has the name of the new button. Saving keeps that change with Note 2.', '操作里已经显示了新按钮的名称。保存后，这次修改就会保留在批注 2 中。'),
          t('In the sidebar, click <b>Save note</b>.', '点击侧栏中的<b>保存批注</b>。')
        ),
        open(
          3,
          t('Note 2 is linked to the new button. One warning remains, on Note 3. Which part of that note needs attention?', '批注 2 已经连上了新按钮。现在还有一处警告，在批注 3 上。这次是哪一部分出了问题？'),
          t('Open the red <b>Note 3</b> heading.', '打开红色的<b>批注 3</b>标题。')
        ),
        step('pick', { n: 3, i: 0, trigger: 'input' }, '.pick-target',
          t('Note 3 is waiting for 32 °C. The slider now stops at 24 °C, so it can never reach that old value. This rule needs a temperature the page still has.', '批注 3 等的是 32 °C，可是现在的滑块最高只有 24 °C，调不到原来的数值。这条规则需要一个滑块能达到的温度。'),
          t('In Note 3, click <b>Set on page</b>.', '在批注 3 中点击<b>在页面上设置</b>。')
        ),
        step('sample', { n: 3, i: 0, selector: '#temp', value: '24' }, '',
          t('The warmest setting is now 24 °C, at the far right.', '现在最高温度是 24 °C，在滑块的最右端。'),
          t('Move the temperature slider to <b>24 °C</b>.', '将温度滑块拖到 <b>24 °C</b>。')
        ),
        step('capture', { n: 3, i: 0, selector: '#temp', value: '24' }, '#use-sample',
          t('The page now reads 24 °C. This is the value you want in place of 32 °C.', '页面上的温度现在是 24 °C。你想用这个数值替换原来的 32 °C。'),
          t('Click <b>Use this setting</b>.', '点击<b>使用此设置</b>。')
        ),
        save(3, { recipe: 'repair-setting' },
          t('Note 3’s operation now shows the new value. This is the last repair to keep.', '批注 3 的操作里已经有了新数值。这是要保存的最后一处修复。'),
          t('Click <b>Save note</b>.', '点击<b>保存批注</b>。')
        ),
        open(
          1,
          t('All three repairs are saved. The notes list has no red warnings, and pin 1 is at Target A. You can check its words before rehearsing.', '三处修复都保存了。列表里的红色警告已经消失，标记 1 也在靶心 A 上。试讲前可以再看看里面的文字。'),
          t('In the sidebar, reopen <b>Note 1</b>.', '在侧栏中重新打开<b>批注 1</b>。')
        ),
        start,
        returnToPresenter,
        fire(
          2,
          'click',
          'expand',
          t('Your first test is Note 2. Does its replacement button work during a talk?', '先试批注 2。换过的按钮在演示时能用吗？'),
          t('Click <b>Show forecast</b>.', '点击<b>显示预报</b>。')
        ),
        fire(
          3,
          'input',
          'expand',
          t('Note 2 opened when you showed the forecast. Note 3 has a different repair to test. Its new temperature is 24 °C.', '刚才显示预报时，批注 2 展开了。批注 3 修的是另一处，要试的是新温度 24 °C。'),
          t('Move the slider left, then right to <b>24 °C</b>.', '把滑块先向左拖，再向右拖到 <b>24 °C</b>。')
        ),
        end(t('Note 3 opened at 24 °C. Both repaired rules now work during your talk.', '气温达到 24 °C 时，批注 3 展开了。刚修好的两条规则在演示中都能用了。'))
      ]
    },
    {
      title: t('Give a practice talk', '练习演示'),
      finished: t('Your revised opening is saved in Note 1 for the next rehearsal.', '改好的开场白已经保存在批注 1 里，下次试讲可以接着用。'),
      steps: [
        openPin(
          1,
          t('Now you’ll rehearse the first minute of your talk. Note 1 holds your opening words. Having them ready as soon as you start will help you greet your audience.', '现在来试讲开头的一分钟。批注 1 里写着开场白。让它在演示开始时就显示出来，你就可以直接向观众问好。'),
          t('Click pin <b>1</b>.', '点击标记 <b>1</b>。')
        ),
        save(
          1,
          { initiallyExpanded: true },
          t('The <b>At presentation start</b> setting is set to <b>Collapsed</b>. For your greeting, you want Note 1’s words ready to read. Note 2 can stay folded away.', '<b>演示开始时</b>当前设为<b>收起</b>。开场问好时，你希望能直接读到批注 1。批注 2 可以先收起来。'),
          t('For Note 1, set <b>At presentation start</b> to <b>Expanded</b>, then click <b>Save note</b>.', '把批注 1 的<b>演示开始时</b>设为<b>展开</b>，然后点击<b>保存批注</b>。')
        ),
        start,
        illustrated('windows', read(
          t('<b>PresenTwin · Audience</b> shows the weather page your audience sees. The original window is your presenter view. Pin 1 already shows your opening words there because you chose Expanded.', '<b>PresenTwin · 观众窗口</b>里是观众会看到的天气页面。原来的窗口是演讲者视图。因为刚才选了“展开”，标记 1 的开场白已经在那里显示出来了。'),
          t('Compare the two windows, then return to your <b>presenter view</b>.', '对照这两个窗口，然后回到你的<b>演讲者视图</b>。')
        )),
        step(
          'pin',
          { n: 2, open: true },
          'pin2',
          t('Your opening words are visible beside pin 1. Note 2 still shows just a pin. Suppose you need both notes for the next part of your talk.', '标记 1 旁边已经显示开场白了。批注 2 还只有一个标记。假设接下来的这段话需要同时看两条批注。'),
          t('In your presenter view, click pin <b>2</b>.', '在演讲者视图中点击标记 <b>2</b>。')
        ),
        step(
          'pin',
          { n: 1, open: false },
          'pin1',
          t('Both notes are open in your presenter view. Your audience still sees only the weather page. You’ve finished your opening line and only need Note 2 now.', '现在两条批注都在演讲者视图里展开了，观众仍只看到天气页面。开场白讲完了，接下来只需要看批注 2。'),
          t('Click pin <b>1</b>.', '点击标记 <b>1</b>。')
        ),
        fire(
          1,
          'click',
          'expand',
          t('Note 1 is folded away. Note 2 is still open. Now it’s time for the forecast, and you’ve set up a button for this part of the talk.', '批注 1 已经收起，批注 2 还开着。现在该讲天气预报了，你给这部分设过一个按钮。'),
          t('Click <b>Show forecast</b> on the presenter page.', '在演讲者页面上点击<b>显示预报</b>。')
        ),
        fire(
          2,
          'key',
          'collapse',
          t('Both windows now show the forecast. Note 1 opened again in your presenter view. You’ve finished with Note 2 and have a keyboard rule for it.', '两个窗口现在都显示了预报，批注 1 在演讲者视图中又展开了。批注 2 已经讲完，可以试试为它设的按键规则。'),
          t('Click the weather heading, then press lowercase <b>k</b>.', '点击天气标题，然后按小写 <b>k</b>。')
        ),
        fire(
          2,
          'input',
          'expand',
          t('Note 2 folded away when you pressed k. Now you’re talking about the warm afternoon. The temperature rule for that part uses 24 °C.', '刚才按下 k 后，批注 2 收起来了。接下来要讲温暖的午后，这部分的温度规则用的是 24 °C。'),
          t('Move the slider to <b>24 °C</b>.', '将滑块拖到 <b>24 °C</b>。')
        ),
        fire(
          1,
          'scroll',
          'collapse',
          t('Both windows now show 24 °C. Note 2 opened again on your screen. The last part of your talk is Friday, at the bottom of the five-day forecast.', '两个窗口现在都显示 24 °C，批注 2 也在你的屏幕上重新展开了。最后要讲的是星期五，就在五日预报框的最下方。'),
          t('Inside <b>Five-day forecast</b>, scroll to the bottom.', '在<b>五日预报</b>框中滚动到底部。')
        ),
        end(t('The audience view followed your scroll to Friday. In your presenter view, Note 1 folded away. You’ve reached the end of the weather report.', '观众视图跟着你滚到了星期五，演讲者视图里的批注 1 也收起来了。这次天气播报已经讲完了。')),
        save(
          1,
          { changedText: true },
          t('The audience window has closed. <b>Add note</b> is back at the top of your window. You’re editing again, so this is a good time to change a line for your next talk.', '观众窗口已经关闭，你的窗口顶部又出现了<b>添加批注</b>。现在回到了编辑模式，可以为下次演讲改一句话。'),
          t('Open Note 1 if its box is closed, add a word to your speech, then click <b>Save note</b>.', '如果输入框已关闭，先打开批注 1，在演讲词里加一个字，然后点击<b>保存批注</b>。')
        )
      ]
    },
    ...setupLessons(t, read, picker)
  ];
}

function setupLessons(t, read, picker) {
  const windows = read(
    t('Your project is in the PresenTwin library. Keeping the lesson in this tab gives you a place to come back to while you practice.', '你的项目在 PresenTwin 资料库里。把教程留在这个标签页，练习时就可以随时回来查看。'),
    t('Open the library in another tab, find your project, and click <b>Present</b>.', '在另一个标签页打开资料库，找到你的项目，点击<b>演示</b>。')
  );
  const move = read(
    t('You now have a presenter window with numbered pins and a separate <b>PresenTwin · Audience</b> window. The audience window belongs on the room screen. If that screen is on the right in your display settings, its desktop begins past the laptop’s right edge.', '现在有两个窗口。演讲者窗口带有编号标记，<b>PresenTwin · 观众窗口</b>要放到大屏幕上。如果大屏幕在显示设置中位于右边，它的桌面就在笔记本屏幕的右边缘外。'),
    t('Make the audience window smaller if needed, drag its top bar across that edge, then enlarge it on the room screen.', '必要时先缩小观众窗口，按住标题栏拖过相应边缘，再在大屏幕上放大窗口。')
  );
  const pickWindow = picker(
    'audience',
    t('One preview shows just the forecast. Sharing that window lets you read your speech privately in the other one.', '有一个预览里只有天气预报。共享那个窗口，你就能在另一个窗口里看自己的演讲词。'),
    t('Click the preview you would share with your audience.', '点击你会共享给观众的那个预览。')
  );
  const pickDisplay = picker(
    'display',
    t('This time the meeting will see everything on one screen. Your laptop needs to keep showing your private notes.', '这次参会者会看到一整块屏幕上的内容。笔记本还要留给你看私有批注。'),
    t('Click the preview of the screen showing only the audience page.', '点击只显示观众页面的那块屏幕的预览。')
  );
  const sources = {
    Meet: 'https://support.google.com/meet/answer/9308856?hl=en',
    Zoom: 'https://support.zoom.com/hc/en/article?id=zm_kb&sysparm_article=KB0060596',
    Teams:
      'https://support.microsoft.com/en-us/teams/meetings/present-content-in-microsoft-teams-meetings',
    Windows:
      'https://support.microsoft.com/en-us/windows/hardware/display-graphics/how-to-use-multiple-monitors-in-windows',
    macOS: 'https://support.apple.com/guide/mac-help/mchlb5f905a1/mac',
    Ubuntu: 'https://help.ubuntu.com/stable/ubuntu-help/display-dual-monitors.html.en'
  };
  return [
    {
      title: t('Share one window in a meeting', '在会议中共享一个窗口'),
      finished: t('With sharing stopped and the session over, you can edit your notes again in the project window.', '停止共享并结束演示后，你可以回到项目窗口继续编辑批注。'),
      picture: 'windows',
      routes: {
        'Google Meet': [
          read(
            t('You’re ready to share in Google Meet. You need just the audience window, since your notes are in another window on the same desktop.', '现在可以在 Google Meet 中共享了。你只需要共享观众窗口，因为同一桌面上的另一个窗口里有你的批注。'),
            t('At the bottom of the meeting, click <b>Present now</b>, then choose <b>A window</b>.', '在会议底部点击<b>立即演示</b>，然后选择<b>窗口</b>。')
          )
        ],
        Zoom: [
          read(
            t('You’re ready to share in Zoom. Your notes and the audience page are on the same desktop, so you need a single window.', '现在可以在 Zoom 中共享了。批注和观众页面都在同一桌面上，所以你只需要共享一个窗口。'),
            t('In the meeting controls, click <b>Share</b> to see the previews.', '在会议控件中点击<b>共享</b>，打开预览列表。')
          ),
          read(
            t('Zoom lists available windows under <b>Screens</b> or <b>Basic</b>. Some Linux setups using Wayland only offer whole desktops. If that’s all you see, you need the separate-display lesson for this setup.', 'Zoom 在<b>屏幕</b>或<b>基本</b>中列出可用窗口。有些使用 Wayland 的 Linux 设备只能共享整个桌面。如果你只看到桌面，需要用单独共享一块屏幕那一课的方法。'),
            t('If the audience window is missing from the list, cancel this share.', '如果列表里没有单独的观众窗口，请取消这次共享。')
          )
        ],
        'Microsoft Teams': [
          read(
            t('In Teams, you need just the audience window. Selecting a preview can start the share immediately, so the window title matters.', '在 Teams 中，你只需要共享观众窗口。选中预览就可能立即开始共享，所以要认清窗口标题。'),
            t('In the meeting, click <b>Share</b>, then open <b>Window</b> to see the choices.', '在会议中点击<b>共享</b>，然后打开<b>窗口</b>查看可选项。')
          )
        ]
      },
      before: [
        windows,
        illustrated('windows', read(
          t('You now have two views. <b>PresenTwin · Audience</b> is the page to share. The original window has your numbered pins. On one screen, it helps to keep the two windows side by side.', '现在有了两个视图。<b>PresenTwin · 观众窗口</b>是要共享的页面。原来的窗口带有编号标记。只有一块屏幕时，可以把两个窗口并排放置。'),
          t('If the audience page is a tab in the same window, drag that tab out into its own window. Drag the audience window’s top bar to one side.', '如果观众页面是同一窗口中的一个标签页，先把那个标签页拖出来成为独立窗口。再按住观众窗口的标题栏，把它拖到一侧。')
        )),
        pickWindow
      ],
      after: [
        read(
          t('On a Mac, your meeting app or browser may need screen recording permission. The setting is under <b>System Settings → Privacy &amp; Security</b>.', '在 Mac 上，会议应用或浏览器可能需要录屏权限。这个设置在<b>系统设置 → 隐私与安全性</b>里。'),
          t('If your Mac asks, allow screen recording for that app, then return to the meeting and open Share again.', '如果 Mac 提示需要权限，请允许该应用录屏，再回到会议中重新打开共享选项。')
        ),
        read(
          t('The meeting’s sharing list is open. The audience preview has your page without the numbered pins. Its window title is <b>PresenTwin · Audience</b>.', '会议的共享列表已经打开了。观众窗口的预览里有演示页面，没有编号标记。它的窗口标题是 <b>PresenTwin · 观众窗口</b>。'),
          t('Select <b>PresenTwin · Audience</b> and, if asked, click <b>Share</b>.', '选中 <b>PresenTwin · 观众窗口</b>，如有提示，点击<b>共享</b>。')
        ),
        read(
          t('Sharing has started. How can you check what other people actually see? The meeting preview or someone in the call can tell you.', '共享已经开始了。怎么知道别人实际看到了什么？你可以看会议预览，也可以请参会者帮你确认。'),
          t('In the presenter view, open a note and check what the meeting sees.', '在演讲者视图中打开一条批注，查看参会者看到的内容。')
        ),
        read(
          t('If a pin appears in the meeting preview, the meeting is seeing your private view. You can correct the share before continuing.', '如果会议预览中出现编号标记，说明参会者正在看你的私有视图。你可以在继续演讲前纠正共享范围。'),
          t('If a pin is visible, stop sharing and choose the audience view again.', '如果看到标记，请停止共享，重新选择观众视图。')
        ),
        read(
          t('Your talk is over, but the meeting is still sharing a window. The meeting button is <b>Stop presenting</b> in Meet, <b>Stop Share</b> in Zoom, or <b>Stop sharing</b> in Teams.', '演讲结束了，但会议还在共享窗口。Meet 的按钮叫<b>停止演示</b>，Zoom 和 Teams 的按钮叫<b>停止共享</b>。'),
          t('Stop sharing in the meeting, then click <b>End session</b> in PresenTwin.', '先在会议中停止共享，再到 PresenTwin 点击<b>结束演示</b>。')
        )
      ],
      sources: [
        ['Google Meet', sources.Meet],
        ['Zoom', sources.Zoom],
        ['Teams', sources.Teams]
      ]
    },
    {
      title: t('Connect a projector or second screen', '连接投影仪或第二块屏幕'),
      finished: t('The audience window has closed. Add note is back at the top of your presenter window, where you can edit your notes again.', '观众窗口已经关闭，演讲者窗口顶部又出现了“添加批注”，你可以继续编辑批注了。'),
      picture: 'displays',
      routes: {
        'Windows 11': [
          read(
            t('The room screen is connected. You need space for two different windows, one on each screen. Windows calls this display mode <b>Extend</b>.', '大屏幕已经接好了。你需要两块屏幕各放一个窗口。Windows 把这种显示模式叫作<b>扩展</b>。'),
            t('Hold the <b>Windows logo key</b>, tap <b>P</b>, then choose <b>Extend</b>.', '按住 <b>Windows 徽标键</b>，轻按 <b>P</b>，然后选择<b>扩展</b>。')
          ),
          read(
            t('Each screen has a number in Windows. Which one belongs to the projector?', 'Windows 给每块屏幕都分配了编号。哪个编号对应投影仪呢？'),
            t('Open <b>Settings → System → Display</b> and click <b>Identify</b>.', '打开<b>设置 → 系统 → 显示</b>，点击<b>标识</b>。')
          ),
          read(
            t('The numbers you just saw match the numbered boxes in Display settings. The boxes show where Windows thinks the screens sit on your desk.', '刚才在屏幕上看到的编号，和显示设置中方框的编号一一对应。方框的位置表示 Windows 认为两块屏幕摆在哪里。'),
            t('Drag the display boxes to match your desk, then click <b>Apply</b>.', '按实际位置拖动显示器方框，然后点击<b>应用</b>。')
          ),
        ],
        macOS: [
          read(
            t('The room screen is connected to your Mac. You need it to have its own desktop for the audience window. The setting is called <b>Extended display</b>.', '大屏幕已经连上 Mac。你需要给观众窗口单独留一块桌面。这个设置叫作<b>扩展显示器</b>。'),
            t('Open <b>Apple menu → System Settings → Displays</b>, select the external display, and choose <b>Use as → Extended display</b>.', '打开<b>苹果菜单 → 系统设置 → 显示器</b>，选中外接屏幕，再选择<b>用作 → 扩展显示器</b>。')
          ),
          read(
            t('The arrangement tells your Mac which edge to drag a window across.', '排列图告诉 Mac，从哪一边拖动窗口可以换屏。'),
            t('Under <b>Arrange</b>, move the display boxes to match the two screens on your desk.', '在<b>排列</b>中，按两块屏幕的实际位置摆放方框。')
          ),
        ],
        'Ubuntu GNOME': [
          read(
            t('In Ubuntu, <b>Join Displays</b> lets windows move between screens. Keeping the laptop as the primary display leaves it as your main workspace.', '在 Ubuntu 中，<b>联合显示</b>允许窗口在两块屏幕之间移动。笔记本作为主显示器，仍然是你的主要工作区。'),
            t('In <b>Activities</b>, search for <b>Displays</b>, open it, choose <b>Join Displays</b>, and set your laptop as primary.', '在<b>活动</b>中搜索并打开<b>显示器</b>，选择<b>联合显示</b>，把笔记本设为主显示器。')
          ),
          read(
            t('The boxes represent your two screens. Their positions should match your desk so you know which edge to drag a window across.', '方框代表两块屏幕。它们的位置应该和桌上屏幕的摆放一致，这样才知道从哪一边拖动窗口。'),
            t('Arrange the display boxes, click <b>Apply</b>, then click <b>Keep Changes</b> if the layout looks right.', '排列显示器方框，点击<b>应用</b>，如果画面正确，再点击<b>保留更改</b>。')
          ),
        ]
      },
      before: [
        read(
          t('You have a laptop, a display cable, and a room screen. The goal is to keep your notes on the laptop. The room screen needs the input for the cable you’re using, such as HDMI.', '你有笔记本、显示线和大屏幕。演讲时，自己的批注要留在笔记本上。大屏幕的输入源要和所用的显示线对应，比如 HDMI。'),
          t('Connect the display cable, turn on the room display, and select the matching input.', '接好显示线，打开大屏幕，选择对应的输入源。')
        )
      ],
      after: [
        read(
          t('With Extend, each screen can show a different window. The same page and pointer on both screens indicate mirroring. A blank room screen may mean a power, cable, or input problem.', '扩展模式下，两块屏幕各自可以显示不同窗口。两边的页面和指针完全一样说明正在镜像；大屏幕无画面可能与电源、线缆或输入源有关。'),
          t('Check both screens. If they mirror each other, choose the extended option again. If the room screen is blank, check its power, cable, and input.', '对照两块屏幕。如果两边相同，重新选择扩展模式。如果大屏幕无画面，检查电源、线缆和输入源。')
        ),
        windows,
        move,
        illustrated('displays', read(
          t('Your two windows are in place. Before the audience arrives, you have a chance to check what the projector actually shows during a talk.', '两个窗口都放好了。观众到场前，可以看看演讲时投影仪实际显示什么。'),
          t('In the presenter view, open a note and scroll the page while watching the projector.', '在演讲者视图中打开一条批注，滚动页面，同时查看投影画面。')
        )),
        read(
          t('Did the projected page scroll with you? If the setup is right, only your laptop shows the note you opened. The rehearsal is over.', '投影画面刚才跟着滚动了吗？如果设置正确，刚打开的批注只有在笔记本上看得到。试讲到这里就结束了。'),
          t('In the presenter view, click <b>End session</b>.', '在演讲者视图中点击<b>结束演示</b>。')
        ),
      ],
      sources: [
        ['Windows', sources.Windows],
        ['macOS', sources.macOS],
        ['Ubuntu', sources.Ubuntu]
      ]
    },
    {
      title: t('Share the audience screen in a meeting', '在会议中共享观众屏幕'),
      finished: t('With sharing stopped and the session over, you can edit your notes again in the project window.', '停止共享并结束演示后，你可以回到项目窗口继续编辑批注。'),
      picture: 'displays',
      routes: {
        'Google Meet': [
          read(
            t('You’re ready to share in Meet. This time the audience has a whole screen of its own.', '现在可以在 Meet 中共享了。这次给观众留出了一整块屏幕。'),
            t('In the meeting, choose <b>Present now → Your entire screen</b>.', '在会议中选择<b>立即演示 → 整个屏幕</b>。')
          )
        ],
        Zoom: [
          read(
            t('You’re ready to share in Zoom. You need a whole display this time. Zoom calls this group of choices <b>Screens</b> or <b>Basic</b>.', '现在可以在 Zoom 中共享了。这次要选的是整块显示屏。Zoom 把这些选项放在<b>屏幕</b>或<b>基本</b>中。'),
            t('In the meeting controls, click <b>Share</b>.', '点击会议控件中的<b>共享</b>。')
          )
        ],
        'Microsoft Teams': [
          read(
            t('Teams lists whole displays under <b>Screen</b>. Choosing one may start sharing immediately, so the audience preview needs to show only your page.', 'Teams 在<b>屏幕</b>下列出整块显示屏。选中后可能立即开始共享，所以观众屏幕的预览里应该只有演示页面。'),
            t('In the meeting, click <b>Share</b> and look under <b>Screen</b>.', '在会议中点击<b>共享</b>，查看<b>屏幕</b>下的预览。')
          )
        ]
      },
      before: [
        read(
          t('With two screens you can give one to the meeting and keep the laptop for yourself. This uses the extended desktop from the projector lesson. The presenter view and meeting controls belong on your laptop.', '有两块屏幕时，可以共享一块，笔记本留给自己。这需要先按投影仪课程的方法扩展桌面。演讲者视图和会议控件都应放在笔记本上。'),
          t('With the desktop extended, click <b>Present</b> on your project and move the audience window to the external screen.', '扩展桌面后，在项目上点击<b>演示</b>，把观众窗口拖到外接屏幕。')
        ),
        pickDisplay
      ],
      after: [
        read(
          t('Your computer assigns the screen numbers. The preview showing only the audience page is a better clue than the number.', '屏幕的编号由电脑分配。只显示观众页面的预览，比编号更能说明该选哪块屏幕。'),
          t('Choose that screen and confirm sharing if asked.', '选中那块屏幕，并按提示确认共享。')
        ),
        read(
          t('The meeting is now sharing a screen. Your presenter view is still on the laptop. A private note gives you a way to check which screen people are seeing.', '会议现在正在共享一块屏幕，演讲者视图还在笔记本上。可以用一条私有批注来检查参会者看到的是哪块屏幕。'),
          t('Open a note on the laptop and check the shared preview.', '在笔记本上打开一条批注，查看共享预览。')
        ),
        read(
          t('If a pin appears in the meeting preview, the meeting is seeing your private view. You can correct the share before continuing.', '如果会议预览中出现编号标记，说明参会者正在看你的私有视图。你可以在继续演讲前纠正共享范围。'),
          t('If a pin is visible, stop sharing and choose the audience view again.', '如果看到标记，请停止共享，重新选择观众视图。')
        ),
        read(
          t('Your talk is over. The meeting share and the PresenTwin session are both still running.', '演讲结束了，会议仍在共享屏幕，PresenTwin 也还在演示中。'),
          t('Stop sharing in the meeting, then click <b>End session</b> on your laptop.', '先在会议里停止共享，然后在笔记本上点击<b>结束演示</b>。')
        )
      ],
      sources: [
        ['Google Meet', sources.Meet],
        ['Zoom', sources.Zoom],
        ['Teams', sources.Teams]
      ]
    }
  ];
}
