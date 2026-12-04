/*
	Dimension by HTML5 UP
	html5up.net | @ajlkn
	Free for personal and commercial use under the CCA 3.0 license (html5up.net/license)
*/

(function($) {

	var snowCanvas = document.getElementById('snow');

	if (snowCanvas) {
		var snowContext = snowCanvas.getContext('2d'),
			snowflakes = [],
			snowAnimationFrame,
			snowEnabled = true,
			snowPile = document.getElementById('snow-piles'),
			snowPileHeight = 0,
			snowPileTarget = 0,
			lastSnowTime = 0,
			reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

		function updateSnowPileTarget() {
			var toggleRect = document.getElementById('snow-toggle').getBoundingClientRect(),
				spaceBelowToggle = window.innerHeight - toggleRect.bottom;

			// 電腦、手機同一套規則：積雪最高到下雪按鈕下方 40px，
			// 再由 CSS 的 max-height（min(140px, 18vh)）限制。
			snowPileTarget = Math.max(0, spaceBelowToggle - 40);
			snowPileHeight = Math.min(snowPileHeight, snowPileTarget);
			snowPile.style.setProperty('--snow-height', snowPileHeight + 'px');
			resizePile();
			if (reducedMotion && snowEnabled)
				drawSnow(0);
		}

		function updateSnowPile(time) {
			var elapsed = lastSnowTime ? Math.min(100, time - lastSnowTime) : 0,
				growthRate = 0.004;

			lastSnowTime = time;
			if (!reducedMotion && snowPileHeight < snowPileTarget)
				snowPileHeight = Math.min(snowPileTarget, snowPileHeight + elapsed * growthRate);
			else if (reducedMotion)
				snowPileHeight = snowPileTarget;

			snowPile.style.setProperty('--snow-height', snowPileHeight + 'px');
		}

		// 預先畫好雪花貼圖，之後每幀只要 drawImage，比每片都 arc() 快很多。
		function makeSoftSprite(softness) {
			var canvas = document.createElement('canvas'),
				context = canvas.getContext('2d'),
				gradient = context.createRadialGradient(32, 32, 0, 32, 32, 32),
				core = 0.42 - softness * 0.3;

			canvas.width = canvas.height = 64;
			gradient.addColorStop(0, 'rgba(255, 255, 255, 1)');
			gradient.addColorStop(core, 'rgba(255, 255, 255, ' + (0.92 - softness * 0.45) + ')');
			gradient.addColorStop(core + 0.28, 'rgba(255, 255, 255, ' + (0.28 - softness * 0.12) + ')');
			gradient.addColorStop(1, 'rgba(255, 255, 255, 0)');
			context.fillStyle = gradient;
			context.fillRect(0, 0, 64, 64);
			return canvas;
		}

		function makeCrystalSprite() {
			var canvas = document.createElement('canvas'),
				context = canvas.getContext('2d');

			canvas.width = canvas.height = 64;
			context.translate(32, 32);
			context.strokeStyle = '#ffffff';
			context.fillStyle = '#ffffff';
			context.lineCap = 'round';
			context.lineWidth = 2.6;
			context.shadowColor = 'rgba(255, 255, 255, 0.9)';
			context.shadowBlur = 5;

			for (var arm = 0; arm < 6; arm++) {
				context.save();
				context.rotate(arm * Math.PI / 3);
				context.beginPath();
				context.moveTo(0, 0);
				context.lineTo(0, -24);
				context.moveTo(0, -9);
				context.lineTo(-6.5, -15.5);
				context.moveTo(0, -9);
				context.lineTo(6.5, -15.5);
				context.moveTo(0, -16.5);
				context.lineTo(-4.5, -21);
				context.moveTo(0, -16.5);
				context.lineTo(4.5, -21);
				context.stroke();
				context.restore();
			}

			context.beginPath();
			context.arc(0, 0, 3.2, 0, Math.PI * 2);
			context.fill();
			return canvas;
		}

		var snowSprites = {
				far: makeSoftSprite(0.85),
				mid: makeSoftSprite(0.25),
				bokeh: makeSoftSprite(1),
				crystal: makeCrystalSprite()
			},
			snowPixelRatio = 1,
			snowWidth = 0,
			snowHeight = 0,
			lastFrameTime = 0,
			snowWind = 0,
			snowGust = 0,
			nextGustTime = 4000 + Math.random() * 6000,
			snowPointer = { x: -9999, y: -9999, vx: 0, vy: 0 };

		function resetFlake(flake, scatterY) {
			// depth: 0 = 遠（小、慢、淡、模糊）, 1 = 近（大、快、亮）
			var depth = Math.pow(Math.random(), 1.5),
				isCrystal = depth > 0.62 && depth < 0.93 && Math.random() < 0.3,
				isBokeh = !isCrystal && depth > 0.93,
				radius = 0.55 + depth * 2.6 + Math.random() * 0.7;

			flake.depth = depth;
			flake.type = isCrystal ? 'crystal' : isBokeh ? 'bokeh' : depth < 0.3 ? 'far' : 'mid';
			flake.radius = isCrystal ? radius * 2.1 + 2 : isBokeh ? radius * 2.2 : radius;
			flake.x = Math.random() * (snowWidth + 80) - 40;
			flake.y = scatterY ? Math.random() * snowHeight : -flake.radius * 3 - Math.random() * 60;
			flake.speed = 0.28 + depth * 1.25 + Math.random() * 0.3;
			flake.swayAmp = 0.25 + Math.random() * 0.75;
			flake.swayFreq = 0.0005 + Math.random() * 0.0011;
			flake.phase = Math.random() * Math.PI * 2;
			flake.opacity = isBokeh
				? 0.28 + Math.random() * 0.22
				: Math.min(1, 0.32 + depth * 0.55 + Math.random() * 0.15);
			flake.rotation = Math.random() * Math.PI * 2;
			flake.spin = (Math.random() - 0.5) * 0.03;
			flake.tumble = Math.random() * Math.PI * 2;
			flake.vx = 0;
			flake.vy = 0;
			return flake;
		}

		function resizeSnow() {
			var flakeCount;

			snowPixelRatio = Math.min(window.devicePixelRatio || 1, 2);
			snowWidth = window.innerWidth;
			snowHeight = window.innerHeight;
			// 依面積算，手機和電腦的雪一樣密（每 7500px² 一片）。
			flakeCount = Math.min(260, Math.max(30, Math.floor(snowWidth * snowHeight / 7500)));

			snowCanvas.width = snowWidth * snowPixelRatio;
			snowCanvas.height = snowHeight * snowPixelRatio;
			snowContext.setTransform(snowPixelRatio, 0, 0, snowPixelRatio, 0, 0);

			// 只增減差額，不整批重生（手機網址列伸縮時才不會整片雪閃一下）。
			if (snowflakes.length > flakeCount)
				snowflakes.length = flakeCount;
			while (snowflakes.length < flakeCount)
				snowflakes.push(resetFlake({}, true));

			snowflakes.sort(function(a, b) {
				return a.depth - b.depth;
			});
		}

		function updateWind(time, dt) {
			var breeze = Math.sin(time * 0.00011) * 0.45 + Math.sin(time * 0.00031 + 1.7) * 0.25;

			if (time > nextGustTime) {
				snowGust = (Math.random() < 0.5 ? -1 : 1) * (0.9 + Math.random() * 1.4);
				nextGustTime = time + 7000 + Math.random() * 9000;
			}
			snowGust *= Math.pow(0.992, dt);
			snowWind += (breeze + snowGust - snowWind) * Math.min(1, 0.02 * dt);
		}

		function drawSnow(time) {
			var width = snowWidth,
				height = snowHeight,
				dt = lastFrameTime ? Math.min(3, (time - lastFrameTime) / 16.667) : 0,
				pointerReach = 120,
				friction;

			lastFrameTime = time;
			updateSnowPile(time);
			stepPile(dt);
			updateWind(time, dt);
			friction = Math.pow(0.93, dt);
			snowPointer.vx *= Math.pow(0.85, dt);
			snowPointer.vy *= Math.pow(0.85, dt);

			snowContext.setTransform(snowPixelRatio, 0, 0, snowPixelRatio, 0, 0);
			snowContext.clearRect(0, 0, width, height);

			for (var index = 0; index < snowflakes.length; index++) {
				var flake = snowflakes[index],
					depthScale = 0.35 + flake.depth * 0.9,
					dx = flake.x - snowPointer.x,
					dy = flake.y - snowPointer.y,
					reach = pointerReach * (0.5 + flake.depth * 0.7),
					distanceSq = dx * dx + dy * dy,
					sway, size, sprite;

				// 滑鼠經過時把雪花撥開，並帶一點滑鼠的速度。
				if (distanceSq < reach * reach && distanceSq > 0.01) {
					var distance = Math.sqrt(distanceSq),
						force = Math.pow(1 - distance / reach, 2) * depthScale;

					flake.vx += (dx / distance * 0.9 + snowPointer.vx * 0.05) * force * dt;
					flake.vy += (dy / distance * 0.6 + snowPointer.vy * 0.05) * force * dt;
				}
				flake.vx *= friction;
				flake.vy *= friction;

				sway = Math.sin(time * flake.swayFreq + flake.phase) * flake.swayAmp;
				flake.x += (sway + snowWind * depthScale + flake.vx) * dt;
				flake.y += (flake.speed + flake.vy) * dt;
				flake.rotation += (flake.spin + snowWind * 0.004) * dt;
				flake.tumble += 0.012 * dt;

				// 中、近景的雪花碰到雪面就堆上去（遠景太小、散景在鏡頭前，直接穿過）。
				if ((flake.type === 'mid' || flake.type === 'crystal') &&
					flake.x >= 0 && flake.x < width &&
					flake.y >= pileSurfaceY(flake.x)) {
					depositSnow(flake.x, flake.radius * 0.35, flake.type === 'crystal' ? 3 : 2);
					resetFlake(flake, false);
					continue;
				}
				if (flake.y > height + flake.radius * 3) {
					resetFlake(flake, false);
					continue;
				}
				if (flake.x < -40)
					flake.x += width + 80;
				else if (flake.x > width + 40)
					flake.x -= width + 80;

				sprite = snowSprites[flake.type];
				snowContext.globalAlpha = flake.opacity;

				if (flake.type === 'crystal') {
					var cos = Math.cos(flake.rotation),
						sin = Math.sin(flake.rotation),
						flatten = 0.55 + 0.45 * Math.abs(Math.cos(flake.tumble)),
						ratio = snowPixelRatio;

					size = flake.radius * 2.2;
					snowContext.setTransform(
						ratio * cos * flatten, ratio * sin * flatten,
						-ratio * sin, ratio * cos,
						ratio * flake.x, ratio * flake.y
					);
					snowContext.drawImage(sprite, -size / 2, -size / 2, size, size);
					snowContext.setTransform(ratio, 0, 0, ratio, 0, 0);
				} else {
					size = flake.radius * (flake.type === 'bokeh' ? 3.6 : 3.2);
					snowContext.drawImage(sprite, flake.x - size / 2, flake.y - size / 2, size, size);
				}
			}

			stepPuffs(dt);
			snowContext.globalAlpha = 1;
			drawPile(time);
			if (!reducedMotion && snowEnabled)
				snowAnimationFrame = window.requestAnimationFrame(drawSnow);
			else
				lastFrameTime = 0;
		}

		function moveSnowPointer(x, y) {
			if (snowPointer.x > -9000) {
				snowPointer.vx = snowPointer.vx * 0.5 + (x - snowPointer.x) * 0.5;
				snowPointer.vy = snowPointer.vy * 0.5 + (y - snowPointer.y) * 0.5;
			}
			snowPointer.x = x;
			snowPointer.y = y;
		}
		document.addEventListener('pointermove', function(event) {
			if (event.pointerType !== 'touch')
				moveSnowPointer(event.clientX, event.clientY);
		}, { passive: true });
		// 手機：手指按下、滑動（包含捲動頁面時）都會撥開雪花，跟電腦滑鼠一樣。
		// 用 touch 事件是因為捲動時 pointer 事件會被瀏覽器取消。
		document.addEventListener('touchstart', function(event) {
			var touch = event.touches[0];
			snowPointer.x = snowPointer.y = -9999;
			moveSnowPointer(touch.clientX, touch.clientY);
		}, { passive: true });
		document.addEventListener('touchmove', function(event) {
			var touch = event.touches[0];
			moveSnowPointer(touch.clientX, touch.clientY);
		}, { passive: true });
		document.addEventListener('touchend', function(event) {
			if (!event.touches.length)
				releaseSnowPointer();
		});
		function releaseSnowPointer() {
			snowPointer.x = snowPointer.y = -9999;
			snowPointer.vx = snowPointer.vy = 0;
		}
		document.addEventListener('mouseout', function(event) {
			if (!event.relatedTarget)
				releaseSnowPointer();
		});
		document.addEventListener('pointerup', function(event) {
			if (event.pointerType === 'pen')
				releaseSnowPointer();
		});
		document.addEventListener('visibilitychange', function() {
			lastFrameTime = 0;
		});

		// ── 積雪：用高度表記錄每一欄的雪有多厚，雪花落地就堆上去 ──
		var pileCanvas = document.createElement('canvas'),
			pileContext = pileCanvas.getContext('2d'),
			pileColumnWidth = 4,
			pileColumns = 0,
			pileCanvasWidth = 0,
			pileCanvasHeight = 0,
			pileHeights = [],
			pileEnvelope = [],
			pileBackShape = [],
			pileSparkles = [],
			pileSeeds = [Math.random() * 100, Math.random() * 100, Math.random() * 100],
			pileCap = 0,
			pileNormalMax = Infinity,
			pileRenderScale = 1,
			snowPuffs = [];

		pileCanvas.className = 'snow-pile-canvas';
		snowPile.insertBefore(pileCanvas, snowPile.firstChild);

		function pileShape(x, offset) {
			return 0.5 + 0.5 * (
				Math.sin(x * 0.0042 + pileSeeds[0] + offset) * 0.55 +
				Math.sin(x * 0.0107 + pileSeeds[1] + offset * 2.3) * 0.3 +
				Math.sin(x * 0.029 + pileSeeds[2] + offset * 0.7) * 0.15
			);
		}

		function readPileMax() {
			var value = parseFloat(window.getComputedStyle(snowPile).maxHeight);
			return isFinite(value) ? value : Infinity;
		}

		function pileColumnAt(x) {
			return Math.max(0, Math.min(pileColumns - 1, Math.round(x / pileColumnWidth) + 1));
		}

		function pileSurfaceY(x) {
			return snowHeight - pileHeights[pileColumnAt(x)] * pileRenderScale;
		}

		function resizePile() {
			var width = window.innerWidth,
				canvasHeight = Math.ceil(Math.min(snowPileTarget, window.innerHeight * 0.5)) + 10,
				columns = Math.ceil(width / pileColumnWidth) + 3,
				oldHeights = pileHeights,
				oldColumns = pileColumns,
				column, x;

			if (columns !== oldColumns) {
				pileHeights = [];
				pileEnvelope = [];
				pileBackShape = [];
				for (column = 0; column < columns; column++) {
					x = (column - 1) * pileColumnWidth;
					// 舊的雪按比例搬到新寬度，不會一縮放視窗就整片消失。
					if (oldColumns > 1) {
						var source = column * (oldColumns - 1) / (columns - 1),
							low = Math.floor(source),
							high = Math.min(oldColumns - 1, low + 1);
						pileHeights.push(oldHeights[low] + (oldHeights[high] - oldHeights[low]) * (source - low));
					} else {
						pileHeights.push(0);
					}
					pileEnvelope.push(0.38 + 0.62 * pileShape(x, 0));
					pileBackShape.push(0.72 + 0.5 * pileShape(x, 2.4));
				}
				pileColumns = columns;

				pileSparkles = [];
				for (var index = Math.floor(width / 28); index > 0; index--) {
					pileSparkles.push({
						column: Math.floor(Math.random() * columns),
						depth: 0.06 + Math.random() * 0.75,
						phase: Math.random() * Math.PI * 2,
						speed: 0.0008 + Math.random() * 0.0022,
						size: 0.8 + Math.random() * 1.3
					});
				}
			}

			if (width !== pileCanvasWidth || canvasHeight !== pileCanvasHeight) {
				pileCanvasWidth = width;
				pileCanvasHeight = canvasHeight;
				pileCanvas.width = width * snowPixelRatio;
				pileCanvas.height = canvasHeight * snowPixelRatio;
				pileCanvas.style.height = canvasHeight + 'px';
			}
		}

		function depositSnow(x, amount, spread) {
			var center = pileColumnAt(x);

			for (var offset = -spread; offset <= spread; offset++) {
				var column = center + offset,
					limit, weight;

				if (column < 0 || column >= pileColumns)
					continue;
				limit = Math.min(pileCap, pileEnvelope[column] * pileCap * 1.1);
				weight = 1 - Math.abs(offset) / (spread + 1);
				if (pileHeights[column] < limit)
					pileHeights[column] = Math.min(limit, pileHeights[column] + amount * weight);
			}
		}

		function stepPile(dt) {
			var currentMax = readPileMax(),
				growth = 0.05 * dt,
				maxSlope = pileColumnWidth * 0.9,
				column, limit, difference, moved;

			if (!document.body.classList.contains('is-article-visible'))
				pileNormalMax = currentMax;
			pileCap = Math.min(snowPileHeight, pileNormalMax);
			// 打開文章時積雪區會變矮，整片雪跟著壓扁，關掉後再恢復。
			pileRenderScale = pileCap > 0 ? Math.min(1, currentMax / pileCap) : 1;

			for (column = 0; column < pileColumns; column++) {
				limit = pileEnvelope[column] * pileCap;
				if (reducedMotion)
					pileHeights[column] = limit;
				else if (pileHeights[column] < limit)
					pileHeights[column] = Math.min(limit, pileHeights[column] + growth * (0.4 + pileEnvelope[column]));
				else if (pileHeights[column] > pileCap)
					pileHeights[column] += (pileCap - pileHeights[column]) * Math.min(1, 0.05 * dt);
			}

			// 太陡的地方會往旁邊滑下去，形成自然的雪坡。
			for (column = 0; column < pileColumns - 1; column++) {
				difference = pileHeights[column] - pileHeights[column + 1];
				if (Math.abs(difference) > maxSlope) {
					moved = (Math.abs(difference) - maxSlope) * 0.3 * Math.sign(difference);
					pileHeights[column] -= moved;
					pileHeights[column + 1] += moved;
				}
			}
		}

		function tracePile(context, heightAt, closed) {
			var height = pileCanvasHeight,
				scale = pileRenderScale,
				lastX = (pileColumns - 2) * pileColumnWidth,
				previousX = -pileColumnWidth,
				previousY = height - heightAt(0) * scale;

			context.beginPath();
			if (closed) {
				context.moveTo(previousX, height + 2);
				context.lineTo(previousX, previousY);
			} else {
				context.moveTo(previousX, previousY);
			}
			for (var column = 1; column < pileColumns; column++) {
				var x = (column - 1) * pileColumnWidth,
					y = height - heightAt(column) * scale;

				context.quadraticCurveTo(previousX, previousY, (previousX + x) / 2, (previousY + y) / 2);
				previousX = x;
				previousY = y;
			}
			context.lineTo(lastX, previousY);
			if (closed) {
				context.lineTo(lastX, height + 2);
				context.closePath();
			}
		}

		function frontHeight(column) {
			return pileHeights[column];
		}

		function backHeight(column) {
			return Math.min(pileCap, pileHeights[column] * pileBackShape[column]);
		}

		function drawPile(time) {
			var context = pileContext,
				ratio = snowPixelRatio,
				height = pileCanvasHeight,
				top = height - Math.max(8, pileCap * pileRenderScale),
				gradient;

			context.setTransform(ratio, 0, 0, ratio, 0, 0);
			context.clearRect(0, 0, pileCanvasWidth, height);
			if (pileCap <= 0.5)
				return;

			// 後排：偏藍、半透明，讓雪堆有前後層次。
			tracePile(context, backHeight, true);
			context.fillStyle = 'rgba(208, 222, 244, 0.5)';
			context.fill();

			// 前排主體。
			gradient = context.createLinearGradient(0, top, 0, height);
			gradient.addColorStop(0, 'rgba(255, 255, 255, 0.98)');
			gradient.addColorStop(0.4, 'rgba(243, 247, 255, 0.96)');
			gradient.addColorStop(1, 'rgba(196, 212, 238, 0.94)');
			tracePile(context, frontHeight, true);
			context.fillStyle = gradient;
			context.fill();

			// 表面下方一道淡淡的陰影，看起來比較有厚度。
			context.save();
			context.clip();
			context.translate(0, 4);
			tracePile(context, frontHeight, false);
			context.lineWidth = 6;
			context.strokeStyle = 'rgba(160, 182, 220, 0.2)';
			context.stroke();
			context.restore();

			// 表面亮邊。
			tracePile(context, frontHeight, false);
			context.lineWidth = 1.6;
			context.strokeStyle = '#ffffff';
			context.shadowColor = 'rgba(255, 255, 255, 0.9)';
			context.shadowBlur = 6;
			context.stroke();
			context.shadowBlur = 0;

			// 雪面上一閃一閃的反光。
			context.fillStyle = '#ffffff';
			pileSparkles.forEach(function(sparkle) {
				var surface = pileHeights[sparkle.column] * pileRenderScale,
					twinkle = reducedMotion ? 0.5 : Math.pow(Math.max(0, Math.sin(time * sparkle.speed + sparkle.phase)), 14),
					x, y, arm;

				if (surface < 6 || twinkle < 0.03)
					return;
				x = (sparkle.column - 1) * pileColumnWidth;
				y = height - surface * (1 - sparkle.depth);
				arm = sparkle.size * (1.5 + twinkle * 2.5);
				context.globalAlpha = twinkle;
				context.fillRect(x - arm, y - 0.4, arm * 2, 0.8);
				context.fillRect(x - 0.4, y - arm, 0.8, arm * 2);
				context.beginPath();
				context.arc(x, y, sparkle.size * 0.7, 0, Math.PI * 2);
				context.fill();
			});
			context.globalAlpha = 1;
		}

		function stepPuffs(dt) {
			for (var index = snowPuffs.length - 1; index >= 0; index--) {
				var puff = snowPuffs[index],
					size;

				puff.vy += 0.11 * dt;
				puff.vx *= Math.pow(0.97, dt);
				puff.x += puff.vx * dt;
				puff.y += puff.vy * dt;
				puff.life -= dt;
				if (puff.life <= 0 || (puff.vy > 0 && puff.y > pileSurfaceY(puff.x))) {
					snowPuffs.splice(index, 1);
					continue;
				}
				size = puff.radius * 3.2;
				snowContext.globalAlpha = Math.min(1, puff.life / 25) * 0.9;
				snowContext.drawImage(snowSprites.mid, puff.x - size / 2, puff.y - size / 2, size, size);
			}
		}

		function stompSnow(x, y) {
			var center = pileColumnAt(x);

			// 踩下去的地方凹一點，之後會慢慢被新雪補平。
			for (var offset = -3; offset <= 3; offset++) {
				var column = center + offset;
				if (column >= 0 && column < pileColumns)
					pileHeights[column] = Math.max(0, pileHeights[column] - 3 * (1 - Math.abs(offset) / 4));
			}
			if (reducedMotion)
				return;
			for (var count = 0; count < 12; count++) {
				snowPuffs.push({
					x: x + (Math.random() - 0.5) * 14,
					y: y,
					vx: (Math.random() - 0.5) * 2.8,
					vy: -1 - Math.random() * 2.2,
					radius: 0.7 + Math.random() * 1.5,
					life: 35 + Math.random() * 30
				});
			}
		}

		function setSnowEnabled(enabled) {
			snowEnabled = enabled;
			if (!snowEnabled) {
				window.cancelAnimationFrame(snowAnimationFrame);
				snowContext.clearRect(0, 0, window.innerWidth, window.innerHeight);
			} else if (!reducedMotion) {
				snowAnimationFrame = window.requestAnimationFrame(drawSnow);
			} else {
				drawSnow(0);
			}
		}

		function addSnowMark(event, className) {
			var containerRect = snowPile.getBoundingClientRect(),
				mark = document.createElement('span');

			mark.className = className;
			mark.style.left = event.clientX - containerRect.left + 'px';
			mark.style.top = event.clientY - containerRect.top + 'px';
			snowPile.appendChild(mark);
			window.setTimeout(function() {
				mark.remove();
			}, className === 'snow-mouse-print' ? 3400 : 3100);
		}

		function isOnSnow(event) {
			return pileHeights[pileColumnAt(event.clientX)] * pileRenderScale > 4 &&
				event.clientY >= pileSurfaceY(event.clientX) - 2;
		}

		resizeSnow();
		updateSnowPileTarget();
		window.addEventListener('resize', resizeSnow);
		window.addEventListener('resize', updateSnowPileTarget);
		window.addEventListener('load', function() {
			window.setTimeout(updateSnowPileTarget, 1300);
		});
		if (window.ResizeObserver)
			new ResizeObserver(updateSnowPileTarget).observe(document.getElementById('snow-toggle'));
		document.addEventListener('click', function(event) {
			if (!snowEnabled || !isOnSnow(event))
				return;

			addSnowMark(event, 'snow-mouse-print');
			stompSnow(event.clientX, event.clientY);
			if (reducedMotion)
				drawSnow(0);
		});
		if (reducedMotion) {
			drawSnow(0);
		} else {
			snowAnimationFrame = window.requestAnimationFrame(drawSnow);
		}
	}

	var snowToggle = document.getElementById('snow-toggle');
	if (snowToggle) {
		snowToggle.addEventListener('click', function() {
			var enabled = snowToggle.getAttribute('aria-pressed') !== 'true';

			snowToggle.setAttribute('aria-pressed', enabled);
			snowToggle.setAttribute('title', enabled ? '關閉下雪' : '開啟下雪');
		document.body.classList.toggle('snow-disabled', !enabled);
			setSnowEnabled(enabled);
		});
	}

	var	$window = $(window),
		$body = $('body'),
		$wrapper = $('#wrapper'),
		$header = $('#header'),
		$footer = $('#footer'),
		$main = $('#main'),
		$main_articles = $main.children('article');

	// Breakpoints.
		breakpoints({
			xlarge:   [ '1281px',  '1680px' ],
			large:    [ '981px',   '1280px' ],
			medium:   [ '737px',   '980px'  ],
			small:    [ '481px',   '736px'  ],
			xsmall:   [ '361px',   '480px'  ],
			xxsmall:  [ null,      '360px'  ]
		});

	// Play initial animations on page load.
		var loadingScreen = document.getElementById('loading-screen'),
			loadingElapsedTime = window.performance && window.performance.now ? window.performance.now() : 0,
			loadingWarningTimeout = window.setTimeout(function() {
				loadingScreen.classList.add('is-slow');
			}, Math.max(0, 4000 - loadingElapsedTime));

		$window.on('load', function() {
			var loadingAvatar = loadingScreen.querySelector('img'),
				logo = document.querySelector('#header .logo'),
				logoRect = logo.getBoundingClientRect(),
				avatarRect = loadingAvatar.getBoundingClientRect(),
				deltaX = logoRect.left + logoRect.width / 2 - (avatarRect.left + avatarRect.width / 2),
				deltaY = logoRect.top + logoRect.height / 2 - (avatarRect.top + avatarRect.height / 2);

			window.clearTimeout(loadingWarningTimeout);

			loadingScreen.classList.add('is-moving');
			window.setTimeout(function() {
				loadingAvatar.style.transform = 'translate(calc(-50% + ' + deltaX + 'px), calc(-50% + ' + deltaY + 'px)) scale(1)';
			}, 50);

			window.setTimeout(function() {
				loadingScreen.classList.add('is-finished');
				$body.removeClass('is-preload');
			}, 1200);
		});

	// Fix: Flexbox min-height bug on IE.
		if (browser.name == 'ie') {

			var flexboxFixTimeoutId;

			$window.on('resize.flexbox-fix', function() {

				clearTimeout(flexboxFixTimeoutId);

				flexboxFixTimeoutId = setTimeout(function() {

					if ($wrapper.prop('scrollHeight') > $window.height())
						$wrapper.css('height', 'auto');
					else
						$wrapper.css('height', '100vh');

				}, 250);

			}).triggerHandler('resize.flexbox-fix');

		}

	// Nav.
		var $nav = $header.children('nav'),
			$nav_li = $nav.find('li');

	// Main.
		var	delay = 325,
			locked = false;

		// Methods.
			$main._show = function(id, initial) {

				var $article = $main_articles.filter('#' + id);

				// No such article? Bail.
					if ($article.length == 0)
						return;

				// Handle lock.

					// Already locked? Speed through "show" steps w/o delays.
						if (locked || (typeof initial != 'undefined' && initial === true)) {

							// Mark as switching.
								$body.addClass('is-switching');

							// Mark as visible.
								$body.addClass('is-article-visible');

							// Deactivate all articles (just in case one's already active).
								$main_articles.removeClass('active');

							// Hide header, footer.
								$header.hide();
								$footer.hide();

							// Show main, article.
								$main.show();
								$article.show();

							// Activate article.
								$article.addClass('active');

							// Unlock.
								locked = false;

							// Unmark as switching.
								setTimeout(function() {
									$body.removeClass('is-switching');
								}, (initial ? 1000 : 0));

							return;

						}

					// Lock.
						locked = true;

				// Article already visible? Just swap articles.
					if ($body.hasClass('is-article-visible')) {

						// Deactivate current article.
							var $currentArticle = $main_articles.filter('.active');

							$currentArticle.removeClass('active');

						// Show article.
							setTimeout(function() {

								// Hide current article.
									$currentArticle.hide();

								// Show article.
									$article.show();

								// Activate article.
									setTimeout(function() {

										$article.addClass('active');

										// Window stuff.
											$window
												.scrollTop(0)
												.triggerHandler('resize.flexbox-fix');

										// Unlock.
											setTimeout(function() {
												locked = false;
											}, delay);

									}, 25);

							}, delay);

					}

				// Otherwise, handle as normal.
					else {

						// Mark as visible.
							$body
								.addClass('is-article-visible');

						// Show article.
							setTimeout(function() {

								// Hide header, footer.
									$header.hide();
									$footer.hide();

								// Show main, article.
									$main.show();
									$article.show();

								// Activate article.
									setTimeout(function() {

										$article.addClass('active');

										// Window stuff.
											$window
												.scrollTop(0)
												.triggerHandler('resize.flexbox-fix');

										// Unlock.
											setTimeout(function() {
												locked = false;
											}, delay);

									}, 25);

							}, delay);

					}

			};

			$main._hide = function(addState) {

				var $article = $main_articles.filter('.active');

				// Article not visible? Bail.
					if (!$body.hasClass('is-article-visible'))
						return;

				// Add state?
					if (typeof addState != 'undefined'
					&&	addState === true)
						history.pushState(null, null, '#');

				// Handle lock.

					// Already locked? Speed through "hide" steps w/o delays.
						if (locked) {

							// Mark as switching.
								$body.addClass('is-switching');

							// Deactivate article.
								$article.removeClass('active');

							// Hide article, main.
								$article.hide();
								$main.hide();

							// Show footer, header.
								$footer.show();
								$header.show();

							// Unmark as visible.
								$body.removeClass('is-article-visible');

							// Unlock.
								locked = false;

							// Unmark as switching.
								$body.removeClass('is-switching');

							// Window stuff.
								$window
									.scrollTop(0)
									.triggerHandler('resize.flexbox-fix');

							return;

						}

					// Lock.
						locked = true;

				// Deactivate article.
					$article.removeClass('active');

				// Hide article.
					setTimeout(function() {

						// Hide article, main.
							$article.hide();
							$main.hide();

						// Show footer, header.
							$footer.show();
							$header.show();

						// Unmark as visible.
							setTimeout(function() {

								$body.removeClass('is-article-visible');

								// Window stuff.
									$window
										.scrollTop(0)
										.triggerHandler('resize.flexbox-fix');

								// Unlock.
									setTimeout(function() {
										locked = false;
									}, delay);

							}, 25);

					}, delay);


			};

		// Articles.
			$main_articles.each(function() {

				var $this = $(this);

				// Close.
					$('<div class="close">Close</div>')
						.appendTo($this)
						.on('click', function() {
							location.hash = '';
						});

				// Prevent clicks from inside article from bubbling.
					$this.on('click', function(event) {
						event.stopPropagation();
					});

			});

		// Events.
			$body.on('click', function(event) {

				// Article visible? Hide.
					if ($body.hasClass('is-article-visible'))
						$main._hide(true);

			});

			$window.on('keyup', function(event) {

				switch (event.keyCode) {

					case 27:

						// Article visible? Hide.
							if ($body.hasClass('is-article-visible'))
								$main._hide(true);

						break;

					default:
						break;

				}

			});

			$window.on('hashchange', function(event) {

				// Empty hash?
					if (location.hash == ''
					||	location.hash == '#') {

						// Prevent default.
							event.preventDefault();
							event.stopPropagation();

						// Hide.
							$main._hide();

					}

				// Otherwise, check for a matching article.
					else if ($main_articles.filter(location.hash).length > 0) {

						// Prevent default.
							event.preventDefault();
							event.stopPropagation();

						// Show article.
							$main._show(location.hash.substr(1));

					}

			});

		// Scroll restoration.
		// This prevents the page from scrolling back to the top on a hashchange.
			if ('scrollRestoration' in history)
				history.scrollRestoration = 'manual';
			else {

				var	oldScrollPos = 0,
					scrollPos = 0,
					$htmlbody = $('html,body');

				$window
					.on('scroll', function() {

						oldScrollPos = scrollPos;
						scrollPos = $htmlbody.scrollTop();

					})
					.on('hashchange', function() {
						$window.scrollTop(oldScrollPos);
					});

			}

		// Initialize.

			// Hide main, articles.
				$main.hide();
				$main_articles.hide();

			// Initial article.
				if (location.hash != ''
				&&	location.hash != '#')
					$window.on('load', function() {
						$main._show(location.hash.substr(1), true);
					});

})(jQuery);
