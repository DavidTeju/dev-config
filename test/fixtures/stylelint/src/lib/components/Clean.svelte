<p class="clean">Clean</p>

<style>
	.clean {
		color: var(--ink);
		background: rgb(var(--shadow) / 10%);
		border-color: transparent;
		outline-color: currentColor;
		caret-color: CurrentColor;
		font-size: var(--text-body);
		font-weight: var(--weight-semibold);
		line-height: var(--leading-body);
		letter-spacing: var(--tracking-wide);
		padding: var(--space-2) 0;
		margin: 0;
		border-radius: var(--radius-2);
		box-shadow: var(--elevation-1);
		z-index: var(--layer-sheet);
		opacity: var(--opacity-muted);
		transition: opacity var(--duration-quick) ease-out;
		width: 44px;
		height: 100%;
		flex: 1;
		top: 12px;
		font-weight: inherit;
		opacity: 1;
		z-index: 0;
		margin-top: 0px;
		transition-duration: 0s;
		background-color: TRANSPARENT;
		--icon: url(icons.svg#add);
		--tint: var(--ink);
		width: var(--panel-width, 440px);
		opacity: inherit;
		fill: url(#fade);
		content: "#fff";
		margin-left: var(--runtime-gap, auto);
		border-radius: var(--radius-2, 50%);
		border-style: var(--rule-style, solid);
		padding-bottom: var(--runtime-pad, calc(var(--space-2) * 2));
		--tint-soft: rgb(var(--shadow) / 10%);
		--columns: 3;
		mask-image: linear-gradient(to right, transparent, #000 24px);
		-webkit-mask-image: linear-gradient(to right, transparent, #000 24px);
		transition: left var(--pane-slide, 0s);
		padding-right: var(--panel-over, 0px);
	}
</style>
