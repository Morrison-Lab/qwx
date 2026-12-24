--[[
Print the apostrophe in `[Name](url)'s` as an apostrophe.

Pandoc reads a single quote that comes right after a link, emphasis, code or
math as an opening quote when more single quotes follow in the paragraph,
so `[Hutchinson](url)'s` prints with the wrong mark (Morrison-Lab/lds#4245).
When a later quote can close it, as in `[Hutchinson](url)'s students' work`,
Pandoc reads the text between them as a quotation, and both marks are wrong.

A quotation does not start right after such an element with no space between,
so this filter turns the mark into an apostrophe.

In `[Hutchinson](url)'s 'quoted' word`, that misread quotation ends at the
real one's closing mark, and Pandoc has made the real opening mark an
apostrophe. The filter turns it back.
]]

local OPENING = "\u{2018}"
local APOSTROPHE = "\u{2019}"

local MARKUP = {
  Cite = true, Code = true, Emph = true, Link = true, Math = true,
  SmallCaps = true, Span = true, Strikeout = true, Strong = true,
  Subscript = true, Superscript = true, Underline = true,
}

-- Reopen the real quotation inside a misread one: the last word that starts
-- with a mark after a space. A mark before a digit, as in '90s, is an apostrophe.
local function reopen_quotation(content)
  for i = #content, 2, -1 do
    local el = content[i]
    if el.t == "Str" and content[i - 1].t == "Space"
      and el.text:sub(1, #APOSTROPHE) == APOSTROPHE then
      local rest = el.text:sub(#APOSTROPHE + 1)
      if not rest:match("^%d") then
        el.text = OPENING .. rest
        content[i] = el
        return
      end
    end
  end
end

function Inlines(inlines)
  local result = pandoc.Inlines({})
  local changed = false
  local previous = nil
  for _, el in ipairs(inlines) do
    local after_markup = previous and MARKUP[previous.t]
    if after_markup and el.t == "Str" and el.text:sub(1, #OPENING) == OPENING then
      result:insert(pandoc.Str(APOSTROPHE .. el.text:sub(#OPENING + 1)))
      changed = true
    elseif after_markup and el.t == "Quoted" and el.quotetype == "SingleQuote" then
      reopen_quotation(el.content)
      result:insert(pandoc.Str(APOSTROPHE))
      result:extend(el.content)
      result:insert(pandoc.Str(APOSTROPHE))
      changed = true
    else
      result:insert(el)
    end
    previous = el
  end
  if changed then return result end
end
