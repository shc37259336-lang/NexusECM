from io import BytesIO

from openpyxl import Workbook


DRAWING_REGISTER_HEADERS = [
    "sequence_no",
    "discipline",
    "building_no",
    "drawing_no",
    "drawing_title",
    "sheet_no",
    "latest_revision",
    "packages",
    "file_name",
    "版本1",
    "日期1",
    "摘要1",
    "版本2",
    "日期2",
    "摘要2",
    "版本3",
    "日期3",
    "摘要3",
]


def build_register_template() -> bytes:
    workbook = Workbook()
    register = workbook.active
    register.title = "Drawing Register"
    register.append(DRAWING_REGISTER_HEADERS)
    register.append(
        [
            1,
            "ARCH",
            "D01A",
            "D01A-L0100",
            "Cleanroom Layout",
            "S01",
            "B",
            "Main Contractor;Cleanroom Package",
            "D01A-L0100_Cleanroom Layout.dwg",
            "A",
            "20260520",
            "IFB",
            "B",
            "2026-06-20",
            "IFB",
            None,
            None,
            None,
        ]
    )

    packages = workbook.create_sheet("Package Dictionary")
    packages.append(["package_code", "package_name", "remark"])
    packages.append(["MAIN", "Main Contractor", "Example package"])

    instructions = workbook.create_sheet("Instructions")
    for row in [
        ["drawing_no is the unique identity within one project."],
        ["latest_revision must exist in issue history."],
        ["packages should be separated by semicolon ;"],
        ["dates should use YYYYMMDD or YYYY-MM-DD."],
        ["issue triplets are 版本N / 日期N / 摘要N."],
        ["empty issue triplet means stop parsing subsequent issue history."],
    ]:
        instructions.append(row)

    buffer = BytesIO()
    workbook.save(buffer)
    return buffer.getvalue()
