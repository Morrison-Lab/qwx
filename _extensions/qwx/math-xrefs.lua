-- Number and link a cross-reference written inside a formula.
--
-- Quarto resolves `@id` in prose but not in math, so the reason beside a
-- derivation step, such as `\text{(@thm-spectral)}`, reaches the reader as the
-- raw text "@thm-spectral". This filter counts theorem-type divs and equations
-- in document order, as Quarto numbers them on a page, and rewrites each `@id`
-- in math to its label ("Theorem 59"), linked to the div in HTML and PDF output.
--
-- An id on another page is linked too when a filter that runs before this one
-- names its label and URL in the metadata: `cross-page-refs.lua` in
-- `qwx-math-targets`, or a site's own filter in `page-xrefs-math`.
-- A citation that nothing resolves stays as written, with a warning.

local LABELS = {
  thm = "Theorem",
  lem = "Lemma",
  cor = "Corollary",
  prp = "Proposition",
  cnj = "Conjecture",
  def = "Definition",
  exm = "Example",
  exr = "Exercise",
  rem = "Remark",
  sol = "Solution",
  eq = "Equation",
}

-- Prefixes that Quarto also numbers, but that this filter cannot count.
local UNCOUNTED = { fig = true, tbl = true, sec = true, lst = true }

local TARGET_KEYS = { "page-xrefs-math", "qwx-math-targets" }

-- The label of each id on this page, such as "Theorem~59".
local local_labels = {}
local counts = {}
-- The label and URL of each id on another page.
local remote = {}

local function prefix_of(id)
  return id:match("^(%a+)%-")
end

local function note(id)
  local prefix = id and prefix_of(id)
  if prefix and LABELS[prefix] and not local_labels[id] then
    counts[prefix] = (counts[prefix] or 0) + 1
    local_labels[id] = LABELS[prefix] .. "~" .. counts[prefix]
  end
end

-- The TeX that stands for a citation of `id`, or nil when nothing resolves it.
local function shown(id)
  local html = quarto.doc.is_format("html")
  local latex = quarto.doc.is_format("pdf") or quarto.doc.is_format("latex")
  if local_labels[id] then
    if latex then
      return "\\text{" .. LABELS[prefix_of(id)] .. "~\\ref{" .. id .. "}}"
    end
    local text = "\\text{" .. local_labels[id] .. "}"
    return html and "\\href{#" .. id .. "}{" .. text .. "}" or text
  end
  local far = remote[id]
  if not far then
    return nil
  end
  local text = "\\text{" .. far.label .. "}"
  if html then
    -- Quarto turns "x.qmd#id" into "x.html#id" in a Link, but not in math.
    return "\\href{" .. far.url:gsub("%.qmd#", ".html#") .. "}{" .. text .. "}"
  elseif latex then
    return "\\href{" .. far.url:gsub("#", "\\#") .. "}{" .. text .. "}"
  end
  return text
end

-- Rewrite each `@id` in a TeX string. Inside `\text{...}` the citation closes
-- the text, prints the label and opens the text again, so the label is set in
-- math mode, where `\href` works.
local function rewrite(tex)
  local out, i, depth, in_text = {}, 1, 0, {}
  while i <= #tex do
    local c = tex:sub(i, i)
    local step = c
    if tex:sub(i, i + 5) == "\\text{" then
      step = "\\text{"
      depth = depth + 1
      in_text[depth] = true
    elseif c == "\\" then
      -- An escaped brace, `\{`, opens no group.
      step = tex:sub(i, i + 1)
    elseif c == "{" then
      depth = depth + 1
      in_text[depth] = false
    elseif c == "}" then
      in_text[depth] = nil
      depth = depth - 1
    end
    local id = c == "@" and tex:match("^@(%a+%-[%w%-_]*%w)", i)
    local label = id and shown(id)
    if label then
      table.insert(out, in_text[depth] and "}" .. label .. "\\text{" or label)
      i = i + 1 + #id
    else
      if id and (LABELS[prefix_of(id)] or UNCOUNTED[prefix_of(id)]) then
        quarto.log.warning("math-xrefs: cannot resolve @" .. id
          .. " in a formula; cite it in the prose beside the formula instead")
      end
      table.insert(out, step)
      i = i + #step
    end
  end
  return table.concat(out)
end

return {
  -- Pass 1: number this page's divs and equations. Quarto holds theorem-type
  -- divs as Theorem nodes, and remarks and solutions as Proof nodes; an
  -- equation's label is still the text "{#eq-foo}" after its display.
  {
    Meta = function(meta)
      for _, key in ipairs(TARGET_KEYS) do
        for id, target in pairs(meta[key] or {}) do
          remote[id] = {
            label = pandoc.utils.stringify(target.label):gsub(utf8.char(160), "~"),
            url = pandoc.utils.stringify(target.url),
          }
        end
        meta[key] = nil
      end
      return meta
    end,
    Theorem = function(el) note(el.identifier) end,
    Proof = function(el) note(el.identifier) end,
    Str = function(el) note(el.text:match("^{#(eq%-[%w%-_]*%w)}$")) end,
  },
  -- Pass 2: rewrite the citations.
  {
    Math = function(el)
      if el.text:find("@", 1, true) then
        el.text = rewrite(el.text)
        return el
      end
    end,
  },
}
