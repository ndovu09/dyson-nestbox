# QR codes

*New in 1.41.0.* Staff make QR codes for links, Wi-Fi, contacts and e-mail, many at once from a list, and print them on sticker sheets or a label printer. Open **🔳 QR codes** in the menu, or from the **Classroom toolkit**.

Every code is made on your device. What you type is not sent anywhere, and no outside service is used.

## One code

Choose what the code holds:

- **Link / Text:** a web address, a sentence or a room name. If an address has no `https://`, the page offers to add it: without it, many phones show the text instead of opening the page.
- **Wi-Fi:** the network name, the kind of encryption and the password. Anyone who scans the code joins the network, so use it for a guest network.
- **Contact:** a name, organisation, phone, e-mail and website, saved as a contact card.
- **Email:** opens a new message with the address, subject and text filled in.

The page shows the code and how full it is. Then:

- **Download SVG (vector)** for print at any size, or **Download PNG**.
- **Colours, logo and error correction:** keep the code dark on a light background. The page warns when the colours are too pale or the wrong way round. A logo in the middle sets the error correction to H.
- Where the browser can read codes itself, the page reads the finished code back and says so.

## Many codes from a list

Open **Many codes** and write one line for each code:

```
Room 12 ; https://example.org/room-12
Library ; https://example.org/library
```

- The part before `;` is the **label** printed beside the code. The part after it is what the code **holds**.
- A line without `;` is a label only. The code then holds the pattern in the field below, where `{label}` stands for the line and `{n}` for its number. Example: `https://example.org/rooms/{n}`.
- **Fill the list from a class** gives one line for each pupil, as first name and initial. **Fill the list from Rooms** gives one line for each room.
- Up to 500 codes at once.

Anyone can scan a printed code. Put nothing private in it: no passwords, and no notes about a child.

## Sticker sheets (A4)

Choose the sheet by the size of one sticker: 65, 24, 21, 14 or 8 per sheet, plain paper to cut out, or **My own sheet…** with your own numbers in millimetres.

1. Press **Print a test page (outlines only)** and print it on plain paper.
2. In the print window choose **A4**, scale **100 %** ("actual size") and **no margins**.
3. Hold the test page against a sticker sheet to the light. If the outlines are off, use **Move right** and **Move down**, in millimetres, and try again.
4. Put a sticker sheet in the printer and press **Print the sheet**.

**Start at sticker number** continues a sheet that is partly used. For a single code, **How many stickers of this code** fills the sheet with copies.

Sheets differ a little between makers, so always test first.

## Thermal label printers

Under **Thermal label printer**, choose the printer's resolution (203 or 300 dpi) and the printable width in millimetres. The download is pure black and white, with each square of the code a whole number of printer dots. If the code would be too dense to scan at that width, the page says so and gives no file: use a wider label or less content.

## Tips

- Test one code with a phone before you print many.
- Shorter content gives a code with bigger squares, which scans from further away.
- Leave the white margin round the code: scanners need it.

## For admins

**Admin → Features → QR codes** switches the tool off. Nothing is stored, so there is nothing to delete. Class codes, letters and risk-assessment labels keep their QR codes either way.
