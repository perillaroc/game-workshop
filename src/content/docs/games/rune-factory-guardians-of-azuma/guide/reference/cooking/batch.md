---
# 由原稿生成，编辑方法见 docs/guides.md。
title: 多份料理合并备料
description: 先写还要做几份，再扣库存。 已经交给别人的成品不算在库存里。只要交出物品，就把可用成品从目标数里减掉。任务写的是“亲手做”或需要共同料理时，按还要制作的次数填，不能拿成品抵次数。
gameId: rune-factory-guardians-of-azuma
draft: false
gameVersion: Steam 简体中文 1.1.4
verifiedAt: 2026-12-13
sidebar:
  order: 3270
  label: 多份料理合并备料
handbook:
  section: 作物、鱼类与食谱
  title: 多份料理合并备料
  anchor: v2-app-d-14
  descriptionInBody: true
---

<div class="az-article" data-az-chapter="附录D.14">
<p id="line-v2-app-d-14-1"><strong>先写还要做几份，再扣库存。</strong> 已经交给别人的成品不算在库存里。只要交出物品，就把可用成品从目标数里减掉。任务写的是“亲手做”或需要共同料理时，按还要制作的次数填，不能拿成品抵次数。</p>
<figure data-fig="d-batch" id="fig-d-batch"><button type="button" class="art" data-zoom="d-batch" aria-label="放大图示　多份菜共用原料，先算缺多少，再动手做"><img alt="先写需要的成品数，合并直接用料，半成品库存只扣一次，拆剩余部分，最后扣原料并按相反顺序制作。" width="902" height="350" decoding="async" loading="lazy" src="/guides/azuma/figures/d-batch.svg"></button><div class="mini-fig flow"><div class="mini-top"><b>多份菜共用原料，先算缺多少，再动手做</b></div><span class="mini-row"><span>01</span><span><b>目标份数</b>亲手制作另计</span></span><span class="mini-row"><span>02</span><span><b>合并直接用料</b>两道菜共用的酱</span></span><span class="mini-row"><span>03</span><span><b>抵扣已有成品</b>先扣手上这一份</span></span><span class="mini-row"><span>04</span><span><b>拆解缺口</b>多层配方继续拆</span></span><span class="mini-row"><span>05</span><span><b>扣基础原料</b>同名原料合并扣</span></span><span class="mini-row"><span>06</span><span><b>从下往上做</b>酱、色拉、三明治</span></span><div class="mini-foot">两份三明治再留一份鸡蛋色拉。已有色拉和酱各一份，再补吐司 2、蛋 3、醋 1。</div></div><figcaption><span>多份菜共用原料，先算缺多少，再动手做</span><button type="button" data-zoom="d-batch">放大</button></figcaption></figure>
<h2 id="sec-v2-app-d-14-1">拆一张单的顺序</h2>
<ol>
<li id="line-v2-app-d-14-3"><strong>先查直接原料。</strong> 想做两份就整行乘 2。把所有成品的同名原料加在一起。比如汉堡肉和蛋包饭都要番茄酱，两样各一共用掉两份酱。</li>
<li id="line-v2-app-d-14-4"><strong>把现在就有的半成品拿出来。</strong> 一份酱只能抵一次。打算买到手的也可先记一份，另列价格。如果行商当日没来，就把这项从可用库存删除。</li>
<li id="line-v2-app-d-14-5"><strong>拆剩下的半成品。</strong> 缺多少只拆多少。遇到三明治要先拆鸡蛋色拉，再拆蛋黄酱。直到每条都到了<a href="/games/rune-factory-guardians-of-azuma/guide/reference/cooking/ingredients/#v2-app-d-4">基础用料</a>。要再加工睡眠粉等非料理材料，另走<a href="/games/rune-factory-guardians-of-azuma/guide/production/crafting/medicine/#v2-3-10-3">药学</a>。</li>
<li id="line-v2-app-d-14-6"><strong>最后扣基础库存。</strong> 同一批牛奶既可能直接入菜，又可能先做奶酪。两行合计后才能决定要买几份。需要原料等级时只把满足条件的份数写进来。</li>
<li id="line-v2-app-d-14-7"><strong>实际制作反过来。</strong> 先做最底层的酱和米饭，再做中间菜，最后做订单成品。制作一种就核实背包数量、菜单是否解锁、有没有选错同材料的邻项。</li>
</ol>
<p><a id="feast-batch"></a></p>
<h2 id="sec-v2-app-d-14-2">例一　天之宴同做四件</h2>
<div class="table-shell"><div class="scroll-x" tabindex="0"><table>
<thead>
<tr>
<th scope="col">目标</th>
<th scope="col">直接拿什么</th>
<th scope="col">没现成的就多做什么</th>
</tr>
</thead>
<tbody>
<tr id="line-v2-app-d-14-9">
<td><a href="/games/rune-factory-guardians-of-azuma/guide/reference/cooking/drinks/#dish-309">斩蛇酒</a></td>
<td>大米 1、睡眠粉 1</td>
<td>酒要用生米，先把这份大米单放</td>
</tr>
<tr id="line-v2-app-d-14-10">
<td><a href="/games/rune-factory-guardians-of-azuma/guide/reference/cooking/rice/#dish-068">蛋包饭</a></td>
<td>米饭 1、蛋 1、番茄酱 1</td>
<td>大米 1 做米饭。番茄和盐各 1 做酱</td>
</tr>
<tr id="line-v2-app-d-14-11">
<td><a href="/games/rune-factory-guardians-of-azuma/guide/reference/cooking/meat/#dish-137">汉堡肉</a></td>
<td>绞肉 1、番茄酱 1</td>
<td>再加番茄 1、盐 1，别沿用上一份酱</td>
</tr>
<tr id="line-v2-app-d-14-12">
<td><a href="/games/rune-factory-guardians-of-azuma/guide/reference/cooking/meat/#dish-150">奶汁烤菜</a></td>
<td>牛奶 1、小麦粉 1、奶酪 1</td>
<td>奶酪另要牛奶和盐各 1，奶酪和黄油同料</td>
</tr>
</tbody>
</table></div></div>
<p id="line-v2-app-d-14-13"><strong>四件从头做</strong>　大米 2、睡眠粉 1、蛋 1、番茄 2、盐 3、绞肉 1、牛奶 2、小麦粉 1。八种用料合计 13 份。本人尚未触发宴会任务时，材料都齐也可能还不能做。</p>
<ul>
<li id="line-v2-app-d-14-14"><strong>已有大米 2、睡眠粉 1。</strong> 购物只需要六行。番茄 2 × 44、盐 3 × 100、蛋 1 × 200、绞肉 1 × 400、牛奶 2 × 200、小麦粉 1 × 600，共 1,988 G。<a href="/games/rune-factory-guardians-of-azuma/guide/production/cooking/#v2-3-9">去哪里买和怎样改买成品</a>。</li>
<li id="line-v2-app-d-14-15"><strong>已有米饭 1、奶酪 1、番茄酱 1。</strong> 仍缺生米 1、睡眠粉 1、蛋 1、番茄 1、盐 1、绞肉 1、牛奶 1、小麦粉 1。若还剩一份盐，最终不用买盐。</li>
<li id="line-v2-app-d-14-16"><strong>酒和蛋包饭都已经交了。</strong> 只保留后两件。从头做就要绞肉 1、番茄 1、盐 2、牛奶 2、小麦粉 1。选择买番茄酱与奶酪，才会把盐减到 0、牛奶减到 1。交付先看<a href="/games/rune-factory-guardians-of-azuma/guide/story/feast/#v2-1-13">当前任务栏</a>。</li>
</ul>
<p><a id="tea-batch"></a></p>
<h2 id="sec-v2-app-d-14-3">例二　两份抹茶曲奇和一份抹茶布丁</h2>
<div class="table-shell"><div class="scroll-x" tabindex="0"><table>
<thead>
<tr>
<th scope="col">先扣哪一层</th>
<th scope="col">仓里有什么</th>
<th scope="col">还需要什么</th>
</tr>
</thead>
<tbody>
<tr id="line-v2-app-d-14-18">
<td>两张订单合并</td>
<td><a href="/games/rune-factory-guardians-of-azuma/guide/reference/cooking/desserts/#dish-265">抹茶曲奇</a> ×2、<a href="/games/rune-factory-guardians-of-azuma/guide/reference/cooking/desserts/#dish-272">抹茶布丁</a> ×1</td>
<td>小麦粉 2、黄油 2、抹茶 3、牛奶 1、蛋 1</td>
</tr>
<tr id="line-v2-app-d-14-19">
<td>半成品</td>
<td>黄油 1、抹茶 1</td>
<td>再做黄油 1、抹茶 2。基础菜留下的牛奶暂时别动</td>
</tr>
<tr id="line-v2-app-d-14-20">
<td>全部展开</td>
<td>缺的黄油要加奶和盐，缺的抹茶每种草要 2</td>
<td>小麦粉 2、牛奶 2、盐 1、绿草 2、紫草 2、黑草 2、蛋 1</td>
</tr>
<tr id="line-v2-app-d-14-21">
<td>基础库存</td>
<td>牛奶 1、黑草 2</td>
<td>最后补小麦粉 2、牛奶 1、盐 1、蛋 1、绿草 2、紫草 2。黑草已足</td>
</tr>
</tbody>
</table></div></div>
<p id="line-v2-app-d-14-22">点<a href="/games/rune-factory-guardians-of-azuma/guide/reference/cooking/ingredients/#pantry-119">抹茶</a>能看到其他需要它的菜。只做一份点心时也要先看实际配方，烘炒茶叶没有算进来。想用买来的成品茶粉，先查<a href="/games/rune-factory-guardians-of-azuma/guide/reference/supplies/prices/#v2-app-f-1">货单</a>。</p>
<p><a id="salad-batch"></a></p>
<h2 id="sec-v2-app-d-14-4">例三　三明治和色拉争一份酱</h2>
<ul>
<li id="line-v2-app-d-14-24"><a href="/games/rune-factory-guardians-of-azuma/guide/reference/cooking/bento/#dish-185">三明治</a> 2 份，另要<a href="/games/rune-factory-guardians-of-azuma/guide/reference/cooking/sides/#dish-007">鸡蛋色拉</a> 1 份。三明治内含两份色拉，合起来是吐司面包 2、鸡蛋色拉 3。</li>
<li id="line-v2-app-d-14-25">已有鸡蛋色拉 1 份，尚缺 2 份。先留蛋 2、蛋黄酱 2。恰好还有一份蛋黄酱，只需再用蛋 1、醋 1 做酱。</li>
<li id="line-v2-app-d-14-26"><strong>最终缺口</strong>是吐司面包 2、蛋 3、醋 1。先做酱，再做两份色拉，最后用掉两份做三明治，包里应还剩一份色拉。只想交两份三明治就删掉额外色拉那行，重新算。</li>
</ul>
<h2 id="sec-v2-app-d-14-5">离线版怎么核对</h2>
<p id="line-v2-app-d-14-28">打开“备料”，选料理和还需制作的份数，把能用的半成品与原料写到库存里。先选例一，再把番茄酱写成 1，查看番茄从 2 变成 1，盐从 3 变成 2。想看现有材料能做什么，切到按库存查，每道候选按单独制作算。选择多道时回到同一张订单，重新合并用量。</p>
<p id="line-v2-app-d-14-29"><strong>适用边界</strong>　这页按一次制作一份计算。只认已核实的同名材料，肉类、河鱼、食用蘑菇请先单独分配。料理解锁、可选替代、料理等级、库存所在容器、商店换日和交付条件仍要在游戏里核实。</p>
<p id="line-v2-app-d-14-30"><strong>还要交任务时</strong>　<a href="/games/rune-factory-guardians-of-azuma/guide/reference/supplies/dishes/#v2-app-f-6-6">按成品找交付</a>先看需求。含粉末的配方若没拿到成粉，另查<a href="/games/rune-factory-guardians-of-azuma/guide/reference/supplies/medicine/#v2-app-f-6-7">四种粉的制作</a>。</p>
<p id="line-v2-app-d-14-31"><strong>有备料分歧时</strong>　做三种蛋糕或营养盖饭，看<a href="/games/rune-factory-guardians-of-azuma/guide/reference/cooking/differences/#v2-app-d-15">默认用料与实物复核</a>。还没决定成品时先从<a href="/games/rune-factory-guardians-of-azuma/guide/reference/cooking/effects/#v2-app-d-16">目标效果</a>选。</p>
<p id="line-v2-app-d-14-32"><strong>等级另查。</strong> 至尊咖喱和究极咖喱先核 Lv.8 米饭，美味鲜虾烩饭先核 Lv.8 大米。三道都做时留一份生米。资料分歧和备用做法看<a href="/games/rune-factory-guardians-of-azuma/guide/reference/cooking/differences/#meal-grade">米的等级与其他异说</a>。</p>
<p id="line-v2-app-d-14-33"><strong>接着看</strong>　<a href="/games/rune-factory-guardians-of-azuma/guide/production/cooking/#v2-3-9">3.9 料理与加工</a> · <a href="/games/rune-factory-guardians-of-azuma/guide/story/feast/#v2-1-13">1.13 天之宴与重要选择</a> · <a href="/games/rune-factory-guardians-of-azuma/guide/reference/cooking/ingredients/#v2-app-d-4">附录D.4 按原料查成品和用量</a> · <a href="/games/rune-factory-guardians-of-azuma/guide/reference/cooking/unlocks/#v2-app-d-5">附录D.5 按解锁方式找料理</a> · <a href="/games/rune-factory-guardians-of-azuma/guide/reference/supplies/discounts/#v2-app-f-5">附录F.5 折扣日和价格差异</a></p>
<p id="line-v2-app-d-14-34"><strong>依据</strong>　<a href="https://wiki.biligame.com/runefactory/RRFcook" rel="noreferrer noopener" target="_blank" class="source">逐项用量</a> · <a href="https://gamecap.jp/ryu-no-kuni/ryouri.html" rel="noreferrer noopener" target="_blank" class="source">日文复核</a> · <a href="https://appmedia.jp/rf_ryu/78899408" rel="noreferrer noopener" target="_blank" class="source">制作选材</a> · <a href="https://game8.jp/ryunokuni-runefactory/696107" rel="noreferrer noopener" target="_blank" class="source">番茄酱价</a></p>
</div>
