--[[
Print the apostrophe in `[Name](url)'s` as an apostrophe.

Pandoc reads a single quote that comes right after a link, emphasis, code or
math as an opening quote when more single quotes follow in the paragraph,
so `[Hutchinson](url)'s` prints with the wrong mark (Morrison-Lab/lds#4245).
When a later quote can close it, as in `[Hutchinson](url)'s students' work`,
Pandoc reads the text between them as a quotation, and both marks are wrong.

A quotation does not start right after such an element with no space between,
so this filter turns the mark into an apostrophe.
]]

local OPENING = "\u{2018}"
local APOSTROPHE = "\u{2019}"

local MARKUP = {
  Cite = true, Code = true, Emph = true, Link = true, Math = true,
  SmallCaps = true, Span = true, Strikeout = true, Strong = true,
  Subscript = true, Superscript = true, Underline = true,
}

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
